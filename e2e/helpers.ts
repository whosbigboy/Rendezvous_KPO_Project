import { expect } from "@playwright/test";
import type { APIRequestContext, Locator, Page } from "@playwright/test";

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:5173";
export const PASSWORD = "e2e-secret-123";

export type TestUser = {
  email: string;
  name: string;
  password: string;
  token: string;
  id: string;
};

export type UiUser = {
  email: string;
  name: string;
  password: string;
};

export function uniqueEmail(prefix: string): string {
  return `e2e+${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@rendezvous.local`;
}

export function uniqueTitle(prefix = "E2E Встреча"): string {
  return `${prefix} ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function uiUser(prefix: string, name: string): UiUser {
  return { email: uniqueEmail(prefix), name, password: PASSWORD };
}

export async function registerViaApi(
  request: APIRequestContext,
  prefix: string,
  name: string
): Promise<TestUser> {
  const email = uniqueEmail(prefix);
  const response = await request.post("/api/auth/register", {
    data: { email, name, password: PASSWORD }
  });
  expect(response.status(), await response.text()).toBe(201);
  const body = await response.json();
  return { email, name, password: PASSWORD, token: body.access_token, id: body.user.id };
}

export function authHeaders(user: TestUser): Record<string, string> {
  return { Authorization: `Bearer ${user.token}` };
}

export async function createEventViaApi(
  request: APIRequestContext,
  user: TestUser,
  overrides: {
    title?: string;
    event_type?: string;
    capacity?: number;
    price?: number;
    starts_at?: string;
    publish?: boolean;
  } = {}
): Promise<{ id: string; title: string }> {
  const { publish = true, ...fields } = overrides;
  const response = await request.post("/api/events", {
    headers: authHeaders(user),
    data: {
      title: uniqueTitle(),
      description: "Сценарий E2E",
      event_type: "lecture",
      // Ближайший час: свежие встречи оказываются в начале афиши на первой странице.
      starts_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      duration_minutes: 90,
      capacity: 20,
      price: 0,
      ...fields
    }
  });
  expect(response.status(), await response.text()).toBe(201);
  const event = (await response.json()) as { id: string; title: string };
  if (publish) {
    const published = await request.post(`/api/events/${event.id}/publish`, {
      headers: authHeaders(user)
    });
    expect(published.status()).toBe(200);
  }
  return event;
}

export async function openAuthDialog(page: Page): Promise<Locator> {
  const direct = page.getByRole("button", { name: "Войти или зарегистрироваться" });
  if (!(await direct.isVisible())) {
    // В шапке гостя ссылка ведёт в кабинет, оттуда кнопка открывает окно входа.
    await page.getByRole("link", { name: "Войти в аккаунт" }).click();
    await expect(page).toHaveURL(/\/account$/);
  }
  await direct.click();
  const dialog = page.getByRole("dialog", { name: "Вход в аккаунт" });
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function registerViaUi(page: Page, user: UiUser): Promise<void> {
  const dialog = await openAuthDialog(page);
  await dialog.getByRole("button", { name: "Регистрация" }).click();
  await dialog.getByPlaceholder("Как вас представить").fill(user.name);
  await dialog.locator('input[type="email"]').fill(user.email);
  await dialog.locator('input[type="password"]').fill(user.password);
  await dialog.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(dialog).toBeHidden();
}

export async function loginViaUi(page: Page, email: string, password: string): Promise<void> {
  const dialog = await openAuthDialog(page);
  await dialog.locator('input[type="email"]').fill(email);
  await dialog.locator('input[type="password"]').fill(password);
  await dialog.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(dialog).toBeHidden();
}

export async function logoutViaUi(page: Page): Promise<void> {
  await page.getByRole("link", { name: "Настройки профиля" }).click();
  await page.getByRole("button", { name: "Выйти из аккаунта" }).click();
  await expect(page).toHaveURL(/\/$/);
}

export async function createEventViaUi(
  page: Page,
  options: { title: string; capacity?: string; publish?: boolean }
): Promise<string> {
  await page.goto("/events/new");
  await page.getByLabel("Название").fill(options.title);
  if (options.capacity) {
    await page.getByLabel("Мест").fill(options.capacity);
  }
  await page
    .getByRole("button", {
      name: options.publish ? "Сохранить и опубликовать" : "Сохранить черновик"
    })
    .click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
  const eventId = new URL(page.url()).pathname.split("/").pop();
  if (!eventId) {
    throw new Error("Не удалось определить id встречи из URL");
  }
  return eventId;
}

/** Карточка (article) на странице, содержащая указанный текст. */
export function cardByText(page: Page, text: string): Locator {
  return page.locator("article").filter({ hasText: text }).first();
}
