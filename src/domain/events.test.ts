import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventService } from "./events.js";

describe("EventService", () => {
  let service: EventService;
  const startsAt = new Date("2099-01-01T10:00:00Z");

  beforeEach(() => {
    service = new EventService();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2098-01-01T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates and publishes an event for its organizer", () => {
    const event = service.create({
      organizerId: "organizer-1",
      title: "Architecture meetup",
      startsAt,
      capacity: 2
    });

    expect(service.publish(event.id, "organizer-1").status).toBe("published");
    expect(service.listPublished()).toHaveLength(1);
  });

  it("registers a user and refuses duplicate registration", () => {
    const event = service.create({
      organizerId: "organizer-1",
      title: "Architecture meetup",
      startsAt,
      capacity: 2
    });
    service.publish(event.id, "organizer-1");

    expect(service.register(event.id, "user-1").participants).toEqual(["user-1"]);
    expect(() => service.register(event.id, "user-1")).toThrow("already registered");
  });

  it("enforces capacity and organizer permissions", () => {
    const event = service.create({
      organizerId: "organizer-1",
      title: "Architecture meetup",
      startsAt,
      capacity: 1
    });

    expect(() => service.publish(event.id, "other-user")).toThrow("organizer");
    service.publish(event.id, "organizer-1");
    service.register(event.id, "user-1");
    expect(() => service.register(event.id, "user-2")).toThrow("capacity");
  });

  it("rejects invalid event data", () => {
    expect(() =>
      service.create({
        organizerId: "",
        title: "Meetup",
        startsAt,
        capacity: 1
      })
    ).toThrow("Organizer");
    expect(() =>
      service.create({
        organizerId: "organizer-1",
        title: "Meetup",
        startsAt,
        capacity: 0
      })
    ).toThrow("Capacity");
    expect(() =>
      service.create({
        organizerId: "organizer-1",
        title: "Meetup",
        startsAt: new Date("2097-01-01T10:00:00Z"),
        capacity: 1
      })
    ).toThrow("future");
    expect(() =>
      service.create({
        organizerId: "organizer-1",
        title: " ",
        startsAt,
        capacity: 1
      })
    ).toThrow("Title");
  });

  it("cancels an event and blocks further registrations", () => {
    const event = service.create({
      organizerId: "organizer-1",
      title: "Architecture meetup",
      startsAt,
      capacity: 1
    });

    expect(service.cancel(event.id, "organizer-1").status).toBe("cancelled");
    expect(() => service.publish(event.id, "organizer-1")).toThrow("Cancelled");
    expect(() => service.register(event.id, "user-1")).toThrow("published");
  });

  it("rejects missing users and unknown events", () => {
    const event = service.create({
      organizerId: "organizer-1",
      title: "Architecture meetup",
      startsAt,
      capacity: 1
    });

    service.publish(event.id, "organizer-1");
    expect(() => service.register(event.id, " ")).toThrow("User");
    expect(() => service.cancel(event.id, "other-user")).toThrow("organizer");
    expect(() => service.publish("missing", "organizer-1")).toThrow("not found");
  });
});
