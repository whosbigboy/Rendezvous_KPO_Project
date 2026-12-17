import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenStore } from "../api/client";
import { ANNA, json, mockApi } from "../test/fakes";
import { renderWithProviders } from "../test/utils";
import { Layout } from "./Layout";

function layoutApi(unread = 0) {
  return mockApi((url) => {
    if (url === "/api/users/me/notifications/unread-count") return json({ unread });
    if (url === "/api/users/me") return json(ANNA);
    return undefined;
  });
}

function renderLayout() {
  return renderWithProviders(
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<p>Афиша открыта</p>} />
      </Route>
    </Routes>,
    "/"
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe("Layout", () => {
  it("гостю показывает ссылку входа и навигацию", () => {
    layoutApi();
    renderLayout();

    expect(screen.getByRole("link", { name: "Афиша" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Организаторы" })).toHaveAttribute(
      "href",
      "/organizers"
    );
    expect(screen.getByRole("link", { name: "Создать мероприятие" })).toHaveAttribute(
      "href",
      "/events/new"
    );
    expect(screen.getByRole("link", { name: "Войти в аккаунт" })).toHaveAttribute(
      "href",
      "/account"
    );
    expect(screen.queryByRole("link", { name: "Уведомления" })).not.toBeInTheDocument();
    expect(screen.getByText("Афиша открыта")).toBeInTheDocument();
  });

  it("авторизованному показывает имя, настройки и счётчик уведомлений", async () => {
    tokenStore.set("token-1");
    layoutApi(3);
    renderLayout();

    expect(await screen.findByText("Анна Организатор")).toBeInTheDocument();
    const bell = await screen.findByRole("link", { name: "Уведомления" });
    expect(bell).toHaveAttribute("href", "/notifications");
    expect(await screen.findByText("3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Настройки профиля" })).toHaveAttribute(
      "href",
      "/settings"
    );
    expect(screen.getByRole("link", { name: /Анна Организатор/ })).toHaveAttribute(
      "href",
      "/account"
    );
  });
});
