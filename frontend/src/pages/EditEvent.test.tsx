import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenStore } from "../api/client";
import type { EventDto } from "../api/types";
import { ANNA, AUTHOR, findCall, json, makeEvent, mockApi } from "../test/fakes";
import { renderWithProviders } from "../test/utils";
import { EditEventPage } from "./EditEvent";

const EVENT_ID = "e-1";

function editApi(event: EventDto) {
  return mockApi((url, init) => {
    const path = url.split("?")[0];
    if (path === `/api/events/${event.id}` && init.method === "PATCH") {
      const body = JSON.parse(String(init.body));
      return json({ ...event, ...body });
    }
    if (path === `/api/events/${event.id}`) return json(event);
    if (path === `/api/events/${event.id}/publish` && init.method === "POST") {
      return json({ ...event, status: "published" });
    }
    if (path === `/api/events/${event.id}/cancel` && init.method === "POST") {
      return json({ ...event, status: "cancelled" });
    }
    if (path === "/api/users/me") return json(ANNA);
    return undefined;
  });
}

function renderEdit() {
  return renderWithProviders(
    <Routes>
      <Route path="/events/:id/edit" element={<EditEventPage />} />
    </Routes>,
    `/events/${EVENT_ID}/edit`
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe("EditEventPage", () => {
  it("показывает предзаполненную форму и сохраняет изменения через PATCH", async () => {
    tokenStore.set("token-1");
    const event = makeEvent({ id: EVENT_ID, organizer_id: ANNA.id, title: "Старое название" });
    const fetchMock = editApi(event);
    renderEdit();

    const title = (await screen.findByLabelText("Название")) as HTMLInputElement;
    expect(title.value).toBe("Старое название");

    await userEvent.clear(title);
    await userEvent.type(title, "Новое название");
    await userEvent.click(screen.getByRole("button", { name: "Сохранить изменения" }));

    expect(await screen.findByText("Изменения сохранены")).toBeInTheDocument();
    const call = findCall(fetchMock, `/api/events/${EVENT_ID}`, "PATCH");
    expect(call).toBeDefined();
    expect(JSON.parse(String(call?.init.body)).title).toBe("Новое название");
  });

  it("публикует черновик и отменяет опубликованную встречу", async () => {
    tokenStore.set("token-1");
    const draft = makeEvent({ id: EVENT_ID, organizer_id: ANNA.id, status: "draft" });
    const fetchMock = editApi(draft);
    renderEdit();

    await userEvent.click(await screen.findByRole("button", { name: "Опубликовать" }));

    expect(
      await screen.findByText("Мероприятие опубликовано, подписчики получили уведомление")
    ).toBeInTheDocument();
    expect(findCall(fetchMock, `/api/events/${EVENT_ID}/publish`, "POST")).toBeDefined();

    await userEvent.click(screen.getByRole("button", { name: "Отменить мероприятие" }));
    expect(await screen.findByText("Мероприятие отменено")).toBeInTheDocument();
    await waitFor(() => {
      expect(findCall(fetchMock, `/api/events/${EVENT_ID}/cancel`, "POST")).toBeDefined();
    });
  });

  it("не пускает чужого пользователя к редактированию", async () => {
    tokenStore.set("token-1");
    editApi(makeEvent({ id: EVENT_ID, organizer_id: AUTHOR.id }));
    renderEdit();

    expect(await screen.findByRole("heading", { name: "Нет доступа" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Название")).not.toBeInTheDocument();
  });
});
