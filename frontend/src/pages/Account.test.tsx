import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenStore } from "../api/client";
import type { NotificationDto } from "../api/types";
import { ANNA, AUTHOR, findCall, json, makeEvent, mockApi, noContent, page } from "../test/fakes";
import { renderWithProviders } from "../test/utils";
import { AccountPage } from "./Account";

const BOOKED_EVENT = makeEvent({ organizer_id: AUTHOR.id, title: "Квартет у камина" });
const DRAFT = makeEvent({
  id: "e-draft",
  organizer_id: ANNA.id,
  title: "Черновик вечера",
  status: "draft",
  booked_count: 0,
  available_seats: 40
});
const NOTIFICATION: NotificationDto = {
  id: "n-1",
  kind: "event_booked",
  message: "Новая бронь: Иван записался на «Квартет у камина»",
  event_id: BOOKED_EVENT.id,
  created_at: "2026-12-17T12:00:00+04:00",
  read_at: null
};

function accountApi(overrides: { bookings?: number } = {}) {
  return mockApi((url, init) => {
    if (url.includes("/users/me/bookings")) {
      return json(
        page(
          overrides.bookings === 0
            ? []
            : [
                {
                  booking: {
                    id: "b-1",
                    event_id: BOOKED_EVENT.id,
                    user_id: ANNA.id,
                    status: "active",
                    created_at: "2026-12-10T10:00:00Z"
                  },
                  event: BOOKED_EVENT
                }
              ]
        )
      );
    }
    if (url.includes("/users/me/visits")) return json(page([]));
    if (url.includes("/users/me/likes")) return json(page([]));
    if (url.includes("/users/me/events/summary")) {
      return json({ draft: 1, published: 1, cancelled: 0 });
    }
    if (url.includes("/users/me/events")) return json(page([DRAFT]));
    if (url.includes("/users/me/notifications/unread-count")) return json({ unread: 1 });
    if (url.includes("/users/me/notifications")) return json(page([NOTIFICATION]));
    if (url.includes("/users/me/subscriptions")) return json(page([]));
    if (url === "/api/users/me" || url.startsWith("/api/users/me?")) {
      return json(ANNA);
    }
    if (url.includes(`/events/${BOOKED_EVENT.id}/bookings/me`) && init.method === "DELETE") {
      return noContent();
    }
    if (url.includes(`/events/${DRAFT.id}/publish`) && init.method === "POST") {
      return json({ ...DRAFT, status: "published" });
    }
    if (url.includes("/notifications/n-1/read") && init.method === "POST") {
      return json({ ...NOTIFICATION, read_at: "2026-12-17T12:05:00+04:00" });
    }
    return undefined;
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe("AccountPage", () => {
  it("гостю предлагает войти и открывает окно входа", async () => {
    accountApi();
    renderWithProviders(<AccountPage />, "/account");

    expect(await screen.findByRole("heading", { name: "Личный кабинет" })).toBeInTheDocument();
    const open = screen.getByRole("button", { name: "Войти или зарегистрироваться" });
    await userEvent.click(open);

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("показывает профиль, бронь и отменяет её", async () => {
    tokenStore.set("token-1");
    const fetchMock = accountApi();
    renderWithProviders(<AccountPage />, "/account");

    expect(await screen.findByRole("heading", { name: "Анна Организатор" })).toBeInTheDocument();
    expect(screen.getByText("организатор · 1 встреча")).toBeInTheDocument();
    expect(screen.getByText("Квартет у камина")).toBeInTheDocument();
    expect(screen.getByText("бронь активна")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Отменить" }));

    await waitFor(() => {
      expect(findCall(fetchMock, `/events/${BOOKED_EVENT.id}/bookings/me`, "DELETE")).toBeDefined();
    });
    expect(screen.getByRole("link", { name: "Квартет у камина" })).toHaveAttribute(
      "href",
      `/events/${BOOKED_EVENT.id}`
    );
  });

  it("переключает вкладки: история посещений, уведомления, созданные встречи", async () => {
    tokenStore.set("token-1");
    const fetchMock = accountApi();
    renderWithProviders(<AccountPage />, "/account");
    await screen.findByRole("heading", { name: "Анна Организатор" });

    await userEvent.click(screen.getByRole("button", { name: "История посещений" }));
    expect(await screen.findByText("Тут пока пусто")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /^Уведомления/ }));
    const notification = await screen.findByText(/Новая бронь: Иван/);
    const card = notification.closest("article");
    expect(card).not.toBeNull();
    await userEvent.click(within(card as HTMLElement).getByRole("button", { name: "Прочитано" }));
    await waitFor(() => {
      expect(findCall(fetchMock, "/notifications/n-1/read", "POST")).toBeDefined();
    });

    await userEvent.click(screen.getByRole("button", { name: "Созданные и проведённые" }));
    expect(await screen.findByText("Черновик вечера")).toBeInTheDocument();
    expect(screen.getByText("черновик")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Опубликовать" }));

    await waitFor(() => {
      expect(findCall(fetchMock, `/events/${DRAFT.id}/publish`, "POST")).toBeDefined();
    });
  });

  it("показывает пустое состояние, когда броней нет", async () => {
    tokenStore.set("token-1");
    accountApi({ bookings: 0 });
    renderWithProviders(<AccountPage />, "/account");

    expect(await screen.findByText("Броней пока нет")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "афише" })).toHaveAttribute("href", "/");
  });
});
