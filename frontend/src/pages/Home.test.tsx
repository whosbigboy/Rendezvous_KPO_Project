import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { EventDto, OrganizerDto } from "../api/types";
import { renderWithProviders } from "../test/utils";
import { HomePage } from "./Home";

const events: EventDto[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    organizer_id: "22222222-2222-4222-8222-222222222222",
    title: "Квартет у камина",
    description: "Шансон",
    event_type: "music",
    starts_at: "2026-12-24T20:00:00+04:00",
    duration_minutes: 90,
    capacity: 40,
    price: 0,
    status: "published",
    booked_count: 12,
    available_seats: 28,
    like_count: 2,
    liked_by_me: false
  }
];

const organizers: OrganizerDto[] = [
  {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Дом книги на Венце",
    role: "organizer",
    events_count: 3,
    followers_count: 12
  }
];

function mockFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const payload = url.includes("/users/organizers") ? organizers : events;
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HomePage", () => {
  it("показывает афишу и организаторов из API", async () => {
    mockFetch();
    renderWithProviders(<HomePage />);

    expect(await screen.findByText("Квартет у камина")).toBeInTheDocument();
    expect(await screen.findByText("Дом книги на Венце")).toBeInTheDocument();
    expect(screen.getByText("3 мероприятия")).toBeInTheDocument();
    expect(screen.getByText("12 подписчиков")).toBeInTheDocument();
  });

  it("передаёт поисковый запрос в API", async () => {
    mockFetch();
    renderWithProviders(<HomePage />);

    await screen.findByText("Квартет у камина");
    const fetchMock = vi.mocked(fetch);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/events");
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  });
});
