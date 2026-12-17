const TOKEN_KEY = "rendezvous.token";

/** Событие окна: сервер ответил 401 на запрос с токеном — сессия истекла. */
export const AUTH_EXPIRED_EVENT = "rendezvous:auth-expired";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const tokenStore = {
  get(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },
  set(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
  },
  clear(): void {
    localStorage.removeItem(TOKEN_KEY);
  }
};

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
};

/** Единая точка HTTP: JSON, Bearer-токен и текст ошибки из `detail`. */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  // token: null — запрос без авторизации (вход, регистрация): старый токен из
  // хранилища к нему не прикладывается, иначе сервер может отклонить запрос.
  const token = options.token === null ? null : (options.token ?? tokenStore.get());
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    // Логин и регистрация передают token: null — их 401 означает неверный пароль.
    // Сессию сбрасываем, только если ответ относится к актуальному токену:
    // опоздавший 401 от старого запроса не должен выбрасывать из новой сессии.
    if (response.status === 401 && token && tokenStore.get() === token) {
      tokenStore.clear();
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    const detail =
      payload && typeof payload === "object" && "detail" in payload
        ? String((payload as { detail: unknown }).detail)
        : `Request failed with ${response.status}`;
    throw new ApiError(response.status, detail);
  }
  return payload as T;
}
