import { expect, test } from "@playwright/test";

import {
  createEventViaApi,
  loginViaUi,
  logoutViaUi,
  registerViaApi,
  registerViaUi,
  uiUser,
  uniqueTitle
} from "./helpers";

test.describe("Вход и регистрация", () => {
  test("[E2E-02] гостю «Я приду» открывает окно входа и не создаёт бронь", async ({
    page,
    request
  }) => {
    const organizer = await registerViaApi(request, "guestorg", "Автор встречи");
    const event = await createEventViaApi(request, organizer, {
      title: uniqueTitle("E2E Гостевая бронь")
    });

    await page.goto(`/events/${event.id}`);
    await expect(page.getByRole("heading", { name: event.title, level: 1 })).toBeVisible();

    await page.getByRole("button", { name: "Я приду" }).click();

    await expect(page.getByRole("dialog", { name: "Вход в аккаунт" })).toBeVisible();
    const card = await request.get(`/api/events/${event.id}`);
    expect((await card.json()).booked_count).toBe(0);
    await expect(page.getByText("Место забронировано")).toHaveCount(0);
  });

  test("[E2E-03] регистрация через UI открывает личный кабинет с именем в шапке", async ({
    page
  }) => {
    const user = uiUser("signup", "Мария E2E");
    await page.goto("/");

    await registerViaUi(page, user);

    await expect(page.getByRole("heading", { name: user.name })).toBeVisible();
    await expect(page.getByRole("button", { name: "Мои брони" })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(user.name) })).toBeVisible();
    await expect(page.getByRole("link", { name: "Настройки профиля" })).toBeVisible();
  });

  test("[E2E-04] выход возвращает на афишу, повторный вход пускает с теми же данными", async ({
    page
  }) => {
    const user = uiUser("relogin", "Пётр E2E");
    await page.goto("/");
    await registerViaUi(page, user);

    await logoutViaUi(page);
    await expect(page.getByRole("link", { name: "Войти в аккаунт" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Свидания с городом");

    await loginViaUi(page, user.email, user.password);
    await expect(page.getByRole("heading", { name: user.name })).toBeVisible();
  });
});
