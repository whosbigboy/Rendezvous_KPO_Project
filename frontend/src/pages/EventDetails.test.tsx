import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenStore } from "../api/client";
import type { EventDto, MyBookingDto } from "../api/types";
import { ANNA, AUTHOR, findCall, json, makeEvent, mockApi, noContent, page } from "../test/fakes";
import { renderWithProviders } from "../test/utils";
import { EventDetailsPage } from "./EventDetails";

const EVENT_ID = "e-1";

function bookingFor(event: EventDto): MyBookingDto {
  return {
    booking: {
      id: "b-1",
      event_id: event.id,
      user_id: ANNA.id,
      status: "active",
      created_at: "2026-12-10T10:00:00Z"
    },
    event
  };
}

function detailsApi(
  event: EventDto,
  options: { bookings?: MyBookingDto[]; participants?: { id: string; name: string }[] } = {}
) {
  return mockApi((url, init) => {
    const path = url.split("?")[0];
    if (path === `/api/events/${event.id}`) return json(event);
    if (path === "/api/events") return json(page([]));
    if (path === `/api/users/${event.organizer_id}`) {
      return json({ ...AUTHOR, id: event.organizer_id });
    }
    if (path === `/api/events/${event.id}/participants`) {
      return json(page(options.participants ?? []));
    }
    if (path === "/api/users/me/bookings") return json(page(options.bookings ?? []));
    if (path === "/api/users/me/subscriptions") return json(page([]));
    if (path === "/api/users/me") return json(ANNA);
    if (path === `/api/events/${event.id}/like` && init.method === "PUT") {
      return json({ liked: true, like_count: event.like_count + 1 });
    }
    if (path === `/api/events/${event.id}/like` && init.method === "DELETE") {
      return json({ liked: false, like_count: event.like_count - 1 });
    }
    if (path === `/api/events/${event.id}/bookings` && init.method === "POST") {
      return json(bookingFor(event).booking, 201);
    }
    if (path === `/api/events/${event.id}/bookings/me` && init.method === "DELETE") {
      return noContent();
    }
    return undefined;
  });
}

function renderDetails() {
  return renderWithProviders(
    <Routes>
      <Route path="/events/:id" element={<EventDetailsPage />} />
    </Routes>,
    `/events/${EVENT_ID}`
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe("EventDetailsPage", () => {
  it("показывает карточку встречи и создаёт бронь", async () => {
    tokenStore.set("token-1");
    const event = makeEvent({ id: EVENT_ID });
    const fetchMock = detailsApi(event);
    renderDetails();

    expect(await screen.findByRole("heading", { name: "Квартет у камина" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Стоимость и места" })).toBeInTheDocument();
    expect(await screen.findByText("28 из 40")).toBeInTheDocument();
    expect(await screen.findByText("Дом книги на Венце")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Я приду" }));

    await waitFor(() => {
      expect(findCall(fetchMock, `/events/${EVENT_ID}/bookings`, "POST")).toBeDefined();
    });
  });

  it("при активной брони предлагает освободить место", async () => {
    tokenStore.set("token-1");
    const event = makeEvent({ id: EVENT_ID });
    const fetchMock = detailsApi(event, { bookings: [bookingFor(event)] });
    renderDetails();

    expect(await screen.findByText(/Место забронировано/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Освободить место" }));

    await waitFor(() => {
      expect(findCall(fetchMock, `/events/${EVENT_ID}/bookings/me`, "DELETE")).toBeDefined();
    });
  });

  it("переключает лайк кнопкой-сердечком", async () => {
    tokenStore.set("token-1");
    const event = makeEvent({ id: EVENT_ID, like_count: 2, liked_by_me: false });
    const fetchMock = detailsApi(event);
    renderDetails();

    const heart = await screen.findByRole("button", { name: "Нравится: 2" });
    expect(heart).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(heart);

    await waitFor(() => {
      expect(findCall(fetchMock, `/events/${EVENT_ID}/like`, "PUT")).toBeDefined();
    });
  });

  it("блокирует бронь для черновика", async () => {
    tokenStore.set("token-1");
    detailsApi(makeEvent({ id: EVENT_ID, status: "draft" }));
    renderDetails();

    const button = await screen.findByRole("button", { name: "Я приду" });
    expect(button).toBeDisabled();
  });

  it("показывает 404 для неизвестной встречи", async () => {
    mockApi((url) =>
      url.startsWith("/api/events/") ? json({ detail: "Event not found" }, 404) : undefined
    );
    renderDetails();

    expect(await screen.findByText("Мероприятие не найдено")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Вернуться в афишу" })).toHaveAttribute("href", "/");
  });

  it("владельцу показывает отклики и список участников", async () => {
    tokenStore.set("token-1");
    const event = makeEvent({
      id: EVENT_ID,
      organizer_id: ANNA.id,
      booked_count: 1,
      like_count: 3
    });
    detailsApi(event, { participants: [{ id: "u-9", name: "Иван Гость" }] });
    renderDetails();

    expect(await screen.findByRole("heading", { name: "Отклики на встречу" })).toBeInTheDocument();
    expect(screen.getByText("♥ 3")).toBeInTheDocument();
    expect(await screen.findByText("Иван Гость")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Редактировать мероприятие" })).toHaveAttribute(
      "href",
      `/events/${EVENT_ID}/edit`
    );
  });
});
