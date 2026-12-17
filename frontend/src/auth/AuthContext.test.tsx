import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AUTH_EXPIRED_EVENT, api, tokenStore } from "../api/client";
import { AuthProvider, useAuth } from "./AuthContext";

const PROFILE = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "ivan@example.com",
  name: "Иван",
  role: "user",
  created_at: "2026-12-01T10:00:00Z"
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

function Probe() {
  const { user, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="user">{user ? user.name : "гость"}</span>
      <button
        type="button"
        onClick={() => {
          void login("ivan@example.com", "secret123");
        }}
      >
        Войти
      </button>
      <button type="button" onClick={logout}>
        Выйти
      </button>
    </div>
  );
}

function renderAuth() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function stubFetch(handler: (url: string, init: RequestInit) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init ?? {})
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("AuthProvider", () => {
  it("после выхода отзывает токен на сервере и очищает сессию", async () => {
    tokenStore.set("live-token");
    const fetchMock = stubFetch((url) => {
      if (url === "/api/users/me") {
        return jsonResponse(PROFILE);
      }
      if (url === "/api/auth/logout") {
        return new Response(null, { status: 204 });
      }
      return jsonResponse({ detail: "not found" }, 404);
    });
    renderAuth();

    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("Иван"));
    await userEvent.click(screen.getByRole("button", { name: "Выйти" }));

    expect(screen.getByTestId("user")).toHaveTextContent("гость");
    expect(tokenStore.get()).toBeNull();
    const logoutCall = fetchMock.mock.calls.find(([url]) => url === "/api/auth/logout");
    expect(logoutCall).toBeDefined();
    expect(logoutCall?.[1]?.method).toBe("POST");
    expect((logoutCall?.[1]?.headers as Record<string, string>).Authorization).toBe(
      "Bearer live-token"
    );
  });

  it("сбрасывает пользователя, когда запрос получил 401", async () => {
    tokenStore.set("expired-token");
    stubFetch((url) => {
      if (url === "/api/users/me") {
        return jsonResponse(PROFILE);
      }
      return jsonResponse({ detail: "Token has been revoked" }, 401);
    });
    renderAuth();

    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("Иван"));
    await act(async () => {
      await api("/events/1/bookings", { method: "POST" }).catch(() => undefined);
    });

    expect(screen.getByTestId("user")).toHaveTextContent("гость");
    expect(tokenStore.get()).toBeNull();
  });

  it("не стирает токен, если проверка сессии оборвана сетевой ошибкой", async () => {
    tokenStore.set("live-token");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      })
    );
    renderAuth();

    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("гость"));
    expect(tokenStore.get()).toBe("live-token");
  });

  it("отклонённый токен (401) очищает сохранённую сессию при загрузке", async () => {
    tokenStore.set("revoked-token");
    stubFetch(() => jsonResponse({ detail: "Token has been revoked" }, 401));
    renderAuth();

    await waitFor(() => expect(tokenStore.get()).toBeNull());
    expect(screen.getByTestId("user")).toHaveTextContent("гость");
  });
});

describe("api client on 401", () => {
  it("не рассылает событие об истечении сессии при неверном пароле", async () => {
    tokenStore.set("stale-token");
    stubFetch(() => jsonResponse({ detail: "Invalid email or password" }, 401));
    const onExpired = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);

    await expect(
      api("/auth/login", { method: "POST", body: { email: "a@b.ru", password: "x" }, token: null })
    ).rejects.toMatchObject({ status: 401 });

    window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    expect(onExpired).not.toHaveBeenCalled();
  });
});
