import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, api, AUTH_EXPIRED_EVENT, tokenStore } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("api client", () => {
  it("разбирает detail из ответа об ошибке", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ detail: "No seats left" }), { status: 409 }))
    );

    await expect(api("/events/1/bookings", { method: "POST" })).rejects.toEqual(
      expect.objectContaining({ status: 409, message: "No seats left" })
    );
  });

  it("возвращает undefined на 204", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 }))
    );

    await expect(api("/users/1/subscription", { method: "PUT" })).resolves.toBeUndefined();
  });

  it("добавляет Bearer-токен из хранилища", async () => {
    tokenStore.set("token-123");
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    await api("/users/me");

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>;
    const init = calls[0]?.[1] ?? { headers: {} };
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer token-123");
  });

  it("бросает ApiError с кодом", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 500 }))
    );

    await expect(api("/events")).rejects.toBeInstanceOf(ApiError);
  });

  it("на 401 с токеном очищает хранилище и шлёт событие об истечении сессии", async () => {
    tokenStore.set("expired-token");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ detail: "Token has been revoked" }), { status: 401 })
      )
    );
    const onExpired = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);

    await expect(api("/users/me")).rejects.toMatchObject({ status: 401 });

    window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    expect(tokenStore.get()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it("не прикладывает старый токен к входу и регистрации", async () => {
    tokenStore.set("old-token");
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    await api("/auth/login", { method: "POST", body: { email: "a@b.c" }, token: null });

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>;
    const headers = (calls[0]?.[1]?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it("опоздавший 401 со старым токеном не сбрасывает новую сессию", async () => {
    tokenStore.set("old-token");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        // Пока старый запрос летел, пользователь успел войти заново.
        tokenStore.set("new-token");
        return new Response(JSON.stringify({ detail: "Token has been revoked" }), {
          status: 401
        });
      })
    );
    const onExpired = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);

    await expect(api("/users/me", { token: "old-token" })).rejects.toMatchObject({ status: 401 });

    window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    expect(tokenStore.get()).toBe("new-token");
    expect(onExpired).not.toHaveBeenCalled();
  });
});
