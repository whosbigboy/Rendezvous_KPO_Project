import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, api, tokenStore } from "./client";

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
});
