import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenStore } from "../api/client";
import type { EventDto, OrganizerDto, Page } from "../api/types";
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
    events_count: 3,
    followers_count: 12
  }
];

const user = {
  id: "33333333-3333-4333-8333-333333333333",
  email: "ivan@example.com",
  name: "Иван"
};

function page<T>(items: T[], extra: Partial<Page<T>> = {}): Page<T> {
  return {
    items,
    total: extra.total ?? items.length,
    limit: extra.limit ?? 9,
    offset: extra.offset ?? 0
  };
}

function mockFetch(options: { eventsTotal?: number } = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    let payload: unknown;
    if (url.startsWith("/api/users/me/subscriptions")) {
      payload = page([]);
    } else if (url.startsWith("/api/users/me")) {
      payload = user;
    } else if (url.includes("/users/organizers")) {
      payload = page(organizers, { limit: 3 });
    } else {
      payload = page(events, { total: options.eventsTotal ?? events.length });
    }
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe("HomePage", () => {
  it("показывает афишу и организаторов из API", async () => {
    mockFetch();
    renderWithProviders(<HomePage />);

    expect(await screen.findByText("Квартет у камина")).toBeInTheDocument();
    expect(await screen.findByText("Дом книги на Венце")).toBeInTheDocument();
    expect(screen.getByText("3 мероприятия")).toBeInTheDocument();
  });

  it("передаёт поисковый запрос в API", async () => {
    const fetchMock = mockFetch();
    renderWithProviders(<HomePage />);
    await screen.findByText("Квартет у камина");

    await userEvent.type(screen.getByLabelText("Поиск мероприятий"), "джаз");
    await userEvent.click(screen.getByRole("button", { name: "Искать" }));

    await waitFor(() => {
      const urls = fetchMock.mock.calls.map(([input]) => String(input));
      expect(
        urls.some(
          (url) => url.includes("/api/events?") && url.includes("q=%D0%B4%D0%B6%D0%B0%D0%B7")
        )
      ).toBe(true);
    });
  });

  it("листает афишу постранично", async () => {
    const fetchMock = mockFetch({ eventsTotal: 30 });
    renderWithProviders(<HomePage />);
    await screen.findByText("Квартет у камина");

    await userEvent.click(screen.getByRole("button", { name: "2" }));

    await waitFor(() => {
      const urls = fetchMock.mock.calls.map(([input]) => String(input));
      expect(urls.some((url) => url.includes("offset=9") && url.includes("/api/events"))).toBe(
        true
      );
    });
  });

  it("просит войти при выборе фильтра «Подписки» для гостя", async () => {
    mockFetch();
    renderWithProviders(<HomePage />);
    await screen.findByText("Квартет у камина");

    await userEvent.click(screen.getByRole("button", { name: "Подписки" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("вошедшему показывает подписки и кнопку каталога других авторов", async () => {
    tokenStore.set("token-1");
    const fetchMock = mockFetch();
    renderWithProviders(<HomePage />);
    await screen.findByText("Квартет у камина");

    await userEvent.click(screen.getByRole("button", { name: "Подписки" }));

    expect(await screen.findByText("Организаторы, на которых вы подписаны")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Посмотреть других организаторов" })).toHaveAttribute(
      "href",
      "/organizers"
    );
    await waitFor(() => {
      const urls = fetchMock.mock.calls.map(([input]) => String(input));
      expect(
        urls.some((url) => url.includes("/api/events") && url.includes("subscribed=true"))
      ).toBe(true);
      expect(
        urls.some((url) => url.includes("/users/organizers") && url.includes("subscribed=true"))
      ).toBe(true);
      expect(
        urls.some(
          (url) => url.includes("/users/organizers") && url.includes("exclude_subscribed=true")
        )
      ).toBe(true);
    });
  });
});
