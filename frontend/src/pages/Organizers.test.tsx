import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AUTHOR, calledUrls, json, mockApi, page } from "../test/fakes";
import { renderWithProviders } from "../test/utils";
import { OrganizersPage } from "./Organizers";

function organizersApi() {
  return mockApi((url) => {
    if (url.includes("/api/users/organizers")) {
      return json(page([AUTHOR]));
    }
    return undefined;
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("OrganizersPage", () => {
  it("показывает карточки организаторов со ссылкой на профиль", async () => {
    organizersApi();
    renderWithProviders(<OrganizersPage />, "/organizers");

    expect(await screen.findByText("Дом книги на Венце")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Смотреть" })).toHaveAttribute(
      "href",
      `/organizers/${AUTHOR.id}`
    );
    expect(screen.getByText("3 мероприятия")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Подписаться" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "По подписчикам" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("передаёт поиск и сортировку в API", async () => {
    const fetchMock = organizersApi();
    renderWithProviders(<OrganizersPage />, "/organizers");
    await screen.findByText("Дом книги на Венце");

    await userEvent.type(screen.getByLabelText("Поиск организаторов"), "анна");
    await userEvent.click(screen.getByRole("button", { name: "Искать" }));
    await userEvent.click(screen.getByRole("button", { name: "По алфавиту: Я — А" }));

    await waitFor(() => {
      const urls = calledUrls(fetchMock).filter((url) => url.includes("/api/users/organizers"));
      expect(urls.some((url) => url.includes("q=%D0%B0%D0%BD%D0%BD%D0%B0"))).toBe(true);
      expect(urls.some((url) => url.includes("sort=name_desc"))).toBe(true);
    });
    expect(screen.getByRole("button", { name: "По алфавиту: Я — А" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });
});
