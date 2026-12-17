import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { tokenStore } from "../api/client";
import type { SubscriptionDto } from "../api/types";
import { ANNA, AUTHOR, findCall, json, makeEvent, mockApi, noContent, page } from "../test/fakes";
import { renderWithProviders } from "../test/utils";
import { OrganizerPage } from "./Organizer";

function organizerApi(subscription?: SubscriptionDto) {
  return mockApi((url, init) => {
    const path = url.split("?")[0];
    if (path === `/api/users/${AUTHOR.id}/events`) {
      return json(page([makeEvent({ organizer_id: AUTHOR.id, title: "Читальный вечер" })]));
    }
    if (path === `/api/users/${AUTHOR.id}/subscription`) {
      if (init.method === "PUT" || init.method === "DELETE") return noContent();
      return undefined;
    }
    if (path === `/api/users/${AUTHOR.id}`) return json(AUTHOR);
    if (path === "/api/users/me/subscriptions")
      return json(page(subscription ? [subscription] : []));
    if (path === "/api/users/me") return json(ANNA);
    return undefined;
  });
}

function renderOrganizer() {
  return renderWithProviders(
    <Routes>
      <Route path="/organizers/:id" element={<OrganizerPage />} />
    </Routes>,
    `/organizers/${AUTHOR.id}`
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe("OrganizerPage", () => {
  it("показывает профиль, встречи и подписывает на автора", async () => {
    tokenStore.set("token-1");
    const fetchMock = organizerApi();
    renderOrganizer();

    expect(await screen.findByRole("heading", { name: "Дом книги на Венце" })).toBeInTheDocument();
    expect(screen.getByText("встречи")).toBeInTheDocument();
    expect(await screen.findByText("Читальный вечер")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Подписаться" }));

    await waitFor(() => {
      expect(findCall(fetchMock, `/users/${AUTHOR.id}/subscription`, "PUT")).toBeDefined();
    });
  });

  it("для подписанного показывает «Вы подписаны» и отписывает", async () => {
    tokenStore.set("token-1");
    const fetchMock = organizerApi({
      organizer: { id: AUTHOR.id, name: AUTHOR.name },
      created_at: "2026-12-01T10:00:00Z"
    });
    renderOrganizer();

    const button = await screen.findByRole("button", { name: "Вы подписаны" });
    await userEvent.click(button);

    await waitFor(() => {
      expect(findCall(fetchMock, `/users/${AUTHOR.id}/subscription`, "DELETE")).toBeDefined();
    });
  });
});
