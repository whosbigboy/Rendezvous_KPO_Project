import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenStore } from "../api/client";
import { ANNA, findCall, json, makeEvent, mockApi } from "../test/fakes";
import { renderWithProviders } from "../test/utils";
import { CreateEventPage } from "./CreateEvent";

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="path">{location.pathname}</span>;
}

function createApi(createResponse: () => Response = () => json(makeEvent({ id: "e-new" }), 201)) {
  return mockApi((url, init) => {
    const path = url.split("?")[0];
    if (path === "/api/events" && init.method === "POST") return createResponse();
    if (path === "/api/events/e-new/publish" && init.method === "POST") {
      return json(makeEvent({ id: "e-new", status: "published" }));
    }
    if (path === "/api/users/me") return json(ANNA);
    return undefined;
  });
}

function renderCreate() {
  return renderWithProviders(
    <Routes>
      <Route path="/events/new" element={<CreateEventPage />} />
      <Route path="/events/:id" element={<LocationProbe />} />
    </Routes>,
    "/events/new"
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe("CreateEventPage", () => {
  it("гостю показывает приглашение войти и открывает окно входа", async () => {
    createApi();
    renderCreate();

    expect(await screen.findByRole("heading", { name: "Новое мероприятие" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Войти или зарегистрироваться" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("сохраняет черновик и открывает его карточку", async () => {
    tokenStore.set("token-1");
    const fetchMock = createApi();
    renderCreate();
    await screen.findByRole("heading", { name: "Новое мероприятие" });

    await userEvent.type(screen.getByLabelText("Название"), "Вечер разборов кода");
    await userEvent.clear(screen.getByLabelText("Мест"));
    await userEvent.type(screen.getByLabelText("Мест"), "12");
    await userEvent.click(screen.getByRole("button", { name: "Сохранить черновик" }));

    await waitFor(() => {
      expect(screen.getByTestId("path")).toHaveTextContent("/events/e-new");
    });
    const call = findCall(fetchMock, "/api/events", "POST");
    expect(call).toBeDefined();
    const body = JSON.parse(String(call?.init.body));
    expect(body.title).toBe("Вечер разборов кода");
    expect(body.capacity).toBe(12);
    expect(body.starts_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(findCall(fetchMock, "/publish", "POST")).toBeUndefined();
  });

  it("сохраняет и сразу публикует встречу", async () => {
    tokenStore.set("token-1");
    const fetchMock = createApi();
    renderCreate();
    await screen.findByLabelText("Название");

    await userEvent.type(screen.getByLabelText("Название"), "Зимний вечер");
    await userEvent.click(screen.getByRole("button", { name: "Сохранить и опубликовать" }));

    await waitFor(() => {
      expect(findCall(fetchMock, "/api/events/e-new/publish", "POST")).toBeDefined();
      expect(screen.getByTestId("path")).toHaveTextContent("/events/e-new");
    });
  });

  it("показывает текст ошибки API и не уходит со страницы", async () => {
    tokenStore.set("token-1");
    createApi(() => json({ detail: "Event has already started" }, 409));
    renderCreate();
    await screen.findByLabelText("Название");

    await userEvent.type(screen.getByLabelText("Название"), "Поздняя встреча");
    await userEvent.click(screen.getByRole("button", { name: "Сохранить черновик" }));

    expect(await screen.findByText("Event has already started")).toBeInTheDocument();
    expect(screen.queryByTestId("path")).not.toBeInTheDocument();
  });
});
