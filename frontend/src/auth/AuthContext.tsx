import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError, api, AUTH_EXPIRED_EVENT, tokenStore } from "../api/client";
import type { AuthResponse, UserDto } from "../api/types";

type RegisterPayload = {
  email: string;
  name: string;
  password: string;
};

type AuthState = {
  user: UserDto | null;
  token: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<UserDto | null>(null);
  const [token, setToken] = useState<string | null>(() => tokenStore.get());
  const [ready, setReady] = useState(false);

  // Истёкший или отозванный токен: чистим сессию и кеш приватных данных.
  useEffect(() => {
    const onExpired = () => {
      setToken(null);
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [queryClient]);

  useEffect(() => {
    const stored = tokenStore.get();
    if (!stored) {
      setReady(true);
      return;
    }
    let cancelled = false;
    api<UserDto>("/users/me", { token: stored })
      .then((profile) => {
        if (!cancelled) {
          setUser(profile);
          setToken(stored);
        }
      })
      .catch((cause: unknown) => {
        if (cancelled) {
          return;
        }
        // Сессию сбрасывает только явный отказ сервера (401). Оборванный
        // переходом или сетевой сбой запрос не должен стирать сохранённый токен.
        if (cause instanceof ApiError && cause.status === 401) {
          tokenStore.clear();
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const apply = useCallback(
    (payload: AuthResponse) => {
      tokenStore.set(payload.access_token);
      // Кеш гостя помнит liked_by_me=false и старые счётчики — после входа его сбрасываем.
      queryClient.clear();
      setToken(payload.access_token);
      setUser(payload.user);
    },
    [queryClient]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const payload = await api<AuthResponse>("/auth/login", {
        method: "POST",
        body: { email, password },
        token: null
      });
      apply(payload);
    },
    [apply]
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const response = await api<AuthResponse>("/auth/register", {
        method: "POST",
        body: payload,
        token: null
      });
      apply(response);
    },
    [apply]
  );

  const logout = useCallback(() => {
    const stored = tokenStore.get();
    if (stored) {
      // Токен отзывается на сервере; если он уже недействителен — не страшно.
      void api("/auth/logout", { method: "POST", token: stored }).catch(() => undefined);
    }
    tokenStore.clear();
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const refresh = useCallback(async () => {
    const stored = tokenStore.get();
    if (!stored) {
      return;
    }
    const profile = await api<UserDto>("/users/me", { token: stored });
    setUser(profile);
    setToken(stored);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, token, ready, login, register, logout, refresh }),
    [user, token, ready, login, register, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
