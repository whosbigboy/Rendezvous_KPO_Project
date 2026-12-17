import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "../auth/AuthContext";
import { AuthModalProvider, useOpenAuth } from "./AuthModal";

function Page() {
  const open = useOpenAuth();
  const location = useLocation();
  return (
    <div>
      <span data-testid="path">{location.pathname}</span>
      <button type="button" onClick={open}>
        Войти
      </button>
    </div>
  );
}

function renderModal(route = "/settings") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>
          <AuthModalProvider>
            <Routes>
              <Route path="*" element={<Page />} />
            </Routes>
          </AuthModalProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("AuthModal", () => {
  it("не подставляет пароль и переключает его видимость", async () => {
    renderModal();
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));

    const password = screen.getByLabelText("Пароль") as HTMLInputElement;
    expect(password.value).toBe("");
    expect(password.type).toBe("password");

    await userEvent.click(screen.getByRole("button", { name: "Показать пароль" }));
    expect(password.type).toBe("text");
    expect(screen.getByRole("button", { name: "Скрыть пароль" })).toBeInTheDocument();
  });

  it("после входа открывает профиль", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const payload = url.endsWith("/api/auth/login")
          ? {
              access_token: "token-1",
              token_type: "bearer",
              user: { id: "u1", email: "anna@example.com", name: "Анна" }
            }
          : { items: [], total: 0, limit: 10, offset: 0 };
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      })
    );
    renderModal("/events/1");
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));

    const dialog = screen.getByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("E-mail"), "anna@example.com");
    await userEvent.type(within(dialog).getByLabelText("Пароль"), "secret123");
    await userEvent.click(within(dialog).getByRole("button", { name: "Войти" }));

    await waitFor(() => expect(screen.getByTestId("path")).toHaveTextContent("/account"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
