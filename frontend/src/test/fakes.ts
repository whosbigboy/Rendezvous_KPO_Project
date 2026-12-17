import { vi } from "vitest";
import type { EventDto, OrganizerDto, Page, UserDto } from "../api/types";

/** Общие данные и мок сети для компонентных тестов страниц. */

export const ANNA: UserDto = {
  id: "u-1",
  email: "anna@example.com",
  name: "Анна Организатор"
};

export const AUTHOR: OrganizerDto = {
  id: "u-2",
  name: "Дом книги на Венце",
  events_count: 3,
  followers_count: 5
};

export function makeEvent(overrides: Partial<EventDto> = {}): EventDto {
  return {
    id: "e-1",
    organizer_id: "u-2",
    title: "Квартет у камина",
    description: "Вечер камерной музыки",
    event_type: "music",
    starts_at: "2026-12-24T20:00:00+04:00",
    duration_minutes: 90,
    capacity: 40,
    price: 500,
    status: "published",
    booked_count: 12,
    available_seats: 28,
    like_count: 2,
    liked_by_me: false,
    ...overrides
  };
}

export function page<T>(items: T[], extra: Partial<Page<T>> = {}): Page<T> {
  return {
    items,
    total: extra.total ?? items.length,
    limit: extra.limit ?? 10,
    offset: extra.offset ?? 0
  };
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

export function noContent(): Response {
  return new Response(null, { status: 204 });
}

type Handler = (url: string, init: RequestInit) => Response | Promise<Response> | undefined;

export type FetchMock = ReturnType<typeof vi.fn>;

/** Подменяет fetch: первый обработчик, вернувший Response, выигрывает. */
export function mockApi(handler: Handler): FetchMock {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const response = await handler(url, init ?? {});
    return response ?? json({ detail: "Not found" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function calledUrls(fetchMock: FetchMock): string[] {
  return fetchMock.mock.calls.map(([input]) => String(input));
}

export function findCall(
  fetchMock: FetchMock,
  urlPart: string,
  method?: string
): { url: string; init: RequestInit } | undefined {
  const call = fetchMock.mock.calls.find(([input, init]) => {
    const url = String(input);
    const callMethod = (init as RequestInit | undefined)?.method ?? "GET";
    return url.includes(urlPart) && (method === undefined || callMethod === method);
  });
  if (!call) return undefined;
  return { url: String(call[0]), init: (call[1] as RequestInit | undefined) ?? {} };
}
