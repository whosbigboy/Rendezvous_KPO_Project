import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "../test/utils";
import { NotFoundPage } from "./NotFound";

describe("NotFoundPage", () => {
  it("показывает сообщение 404 и ссылку обратно в афишу", () => {
    renderWithProviders(<NotFoundPage />, "/no-such-page");

    expect(screen.getByRole("heading", { name: "Страница не найдена" })).toBeInTheDocument();
    expect(screen.getByText(/ссылка устарела/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Вернуться к афише" })).toHaveAttribute("href", "/");
  });
});
