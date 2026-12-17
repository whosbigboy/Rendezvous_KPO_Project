import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenStore } from "../api/client";
import type { NotificationDto } from "../api/types";
import { ANNA, calledUrls, findCall, json, mockApi, noContent, page } from "../test/fakes";
import { renderWithProviders } from "../test/utils";
import { NotificationsPage } from "./Notifications";

const NOTIFICATION: NotificationDto = {
  id: "n-1",
  kind: "event_published",
  message: "Новое мероприятие от Анна Организатор: Зимний вечер читателей",
  event_id: "e-7",
  created_at: "2026-12-17T12:00:00+04:00",
  read_at: null
};

function notificationsApi() {
  return mockApi((url, init) => {
    const path = url.split("?")[0];
    if (path === "/api/users/me/notifications/unread-count") return json({ unread: 1 });
    if (path === "/api/users/me/notifications") return json(page([NOTIFICATION]));
    if (path === `/api/users/me/notifications/${NOTIFICATION.id}/read` && init.method === "POST") {
      return json({ ...NOTIFICATION, read_at: "2026-12-17T12:05:00+04:00" });
    }
    if (path === `/api/users/me/notifications/${NOTIFICATION.id}` && init.method === "DELETE") {
      return noContent();
    }
    if (path === "/api/users/me") return json(ANNA);
    return undefined;
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe("NotificationsPage", () => {
  it("гостю предлагает войти и открывает окно входа", async () => {
    notificationsApi();
    renderWithProviders(<NotificationsPage />, "/notifications");

    expect(await screen.findByRole("heading", { name: "Уведомления" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("показывает список, отмечает прочитанным и удаляет уведомление", async () => {
    tokenStore.set("token-1");
    const fetchMock = notificationsApi();
    renderWithProviders(<NotificationsPage />, "/notifications");

    expect(await screen.findByText(/Новое мероприятие от Анна Организатор/)).toBeInTheDocument();
    expect(await screen.findByText("Непрочитанных: 1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Открыть" })).toHaveAttribute("href", "/events/e-7");

    await userEvent.click(screen.getByRole("button", { name: "Прочитано" }));
    await waitFor(() => {
      expect(findCall(fetchMock, `/notifications/${NOTIFICATION.id}/read`, "POST")).toBeDefined();
    });

    await userEvent.click(screen.getByRole("button", { name: "Удалить уведомление" }));
    await waitFor(() => {
      expect(findCall(fetchMock, `/notifications/${NOTIFICATION.id}`, "DELETE")).toBeDefined();
    });
  });

  it("фильтр «Непрочитанные» уходит в API", async () => {
    tokenStore.set("token-1");
    const fetchMock = notificationsApi();
    renderWithProviders(<NotificationsPage />, "/notifications");
    await screen.findByText(/Новое мероприятие от Анна Организатор/);

    await userEvent.click(screen.getByRole("button", { name: "Непрочитанные" }));

    await waitFor(() => {
      expect(
        calledUrls(fetchMock).some(
          (url) => url.includes("/users/me/notifications?") && url.includes("unread=true")
        )
      ).toBe(true);
    });
  });
});
