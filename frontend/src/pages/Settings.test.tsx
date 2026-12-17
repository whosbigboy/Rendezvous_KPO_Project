import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenStore } from "../api/client";
import { ANNA, findCall, json, mockApi, noContent } from "../test/fakes";
import { renderWithProviders } from "../test/utils";
import { SettingsPage } from "./Settings";

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="path">{location.pathname}</span>;
}

function settingsApi() {
  return mockApi((url, init) => {
    if (url === "/api/users/me" && init.method === "PATCH") {
      const body = JSON.parse(String(init.body));
      return json({ ...ANNA, ...body });
    }
    if (url === "/api/users/me") return json(ANNA);
    if (url === "/api/auth/logout" && init.method === "POST") return noContent();
    return undefined;
  });
}

function renderSettings() {
  return renderWithProviders(
    <Routes>
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/" element={<LocationProbe />} />
    </Routes>,
    "/settings"
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe("SettingsPage", () => {
  it("сохраняет новое имя через PATCH и показывает уведомление", async () => {
    tokenStore.set("token-1");
    const fetchMock = settingsApi();
    renderSettings();

    const name = (await screen.findByLabelText("Имя")) as HTMLInputElement;
    expect(name.value).toBe("Анна Организатор");
    expect((screen.getByLabelText("E-mail") as HTMLInputElement).value).toBe("anna@example.com");

    await userEvent.clear(name);
    await userEvent.type(name, "Анна Новая");
    await userEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    expect(await screen.findByText("Профиль обновлён")).toBeInTheDocument();
    const call = findCall(fetchMock, "/api/users/me", "PATCH");
    expect(JSON.parse(String(call?.init.body))).toEqual({ name: "Анна Новая" });
  });

  it("при выходе отзывает токен и возвращает на афишу", async () => {
    tokenStore.set("token-1");
    const fetchMock = settingsApi();
    renderSettings();
    await screen.findByLabelText("Имя");

    await userEvent.click(screen.getByRole("button", { name: "Выйти из аккаунта" }));

    await waitFor(() => {
      expect(screen.getByTestId("path")).toHaveTextContent("/");
    });
    expect(findCall(fetchMock, "/api/auth/logout", "POST")).toBeDefined();
    expect(tokenStore.get()).toBeNull();
  });

  it("гостю предлагает войти", async () => {
    settingsApi();
    renderSettings();

    expect(await screen.findByRole("heading", { name: "Настройки профиля" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});
