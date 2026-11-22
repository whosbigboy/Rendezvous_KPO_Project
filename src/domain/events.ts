export type EventStatus = "draft" | "published" | "cancelled";

export interface Event {
  readonly id: string;
  readonly organizerId: string;
  readonly title: string;
  readonly description: string;
  readonly startsAt: Date;
  readonly capacity: number;
  readonly participants: readonly string[];
  readonly status: EventStatus;
}

export interface CreateEventInput {
  organizerId: string;
  title: string;
  description?: string;
  startsAt: Date;
  capacity: number;
}

export class EventService {
  private readonly events = new Map<string, Event>();

  create(input: CreateEventInput): Event {
    if (!input.organizerId.trim()) {
      throw new Error("Organizer is required");
    }
    if (!input.title.trim()) {
      throw new Error("Title is required");
    }
    if (input.startsAt.getTime() <= Date.now()) {
      throw new Error("Event must start in the future");
    }
    if (!Number.isInteger(input.capacity) || input.capacity < 1) {
      throw new Error("Capacity must be a positive integer");
    }

    const event: Event = {
      id: crypto.randomUUID(),
      organizerId: input.organizerId,
      title: input.title.trim(),
      description: input.description?.trim() ?? "",
      startsAt: new Date(input.startsAt),
      capacity: input.capacity,
      participants: [],
      status: "draft"
    };
    this.events.set(event.id, event);
    return event;
  }

  publish(eventId: string, organizerId: string): Event {
    const event = this.requireEvent(eventId);
    if (event.organizerId !== organizerId) {
      throw new Error("Only the organizer can publish an event");
    }
    if (event.status === "cancelled") {
      throw new Error("Cancelled event cannot be published");
    }
    return this.replace(event, { status: "published" });
  }

  register(eventId: string, userId: string): Event {
    const event = this.requireEvent(eventId);
    if (event.status !== "published") {
      throw new Error("Only published events accept registrations");
    }
    if (!userId.trim()) {
      throw new Error("User is required");
    }
    if (event.participants.includes(userId)) {
      throw new Error("User is already registered");
    }
    if (event.participants.length >= event.capacity) {
      throw new Error("Event capacity has been reached");
    }
    return this.replace(event, { participants: [...event.participants, userId] });
  }

  cancel(eventId: string, organizerId: string): Event {
    const event = this.requireEvent(eventId);
    if (event.organizerId !== organizerId) {
      throw new Error("Only the organizer can cancel an event");
    }
    return this.replace(event, { status: "cancelled" });
  }

  listPublished(): Event[] {
    return [...this.events.values()].filter((event) => event.status === "published");
  }

  private requireEvent(eventId: string): Event {
    const event = this.events.get(eventId);
    if (!event) {
      throw new Error("Event not found");
    }
    return event;
  }

  private replace(event: Event, changes: Partial<Event>): Event {
    const updated = { ...event, ...changes };
    this.events.set(event.id, updated);
    return updated;
  }
}
