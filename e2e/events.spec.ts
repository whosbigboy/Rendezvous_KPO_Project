import { expect, test } from "@playwright/test";

import {
  BASE_URL,
  cardByText,
  createEventViaApi,
  createEventViaUi,
  registerViaApi,
  registerViaUi,
  uniqueTitle,
  uiUser
} from "./helpers";

const DESKTOP = { viewport: { width: 1440, height: 900 } };

test.describe("Мероприятия и брони", () => {
  test("[E2E-05] черновик создаётся через форму и не попадает в афишу", async ({
    page,
    request
  }) => {
    await page.goto("/");
    await registerViaUi(page, uiUser("draft", "Черновик E2E"));
    const title = uniqueTitle("E2E Черновик");

    await createEventViaUi(page, { title, publish: false });

    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("link", { name: title })).toHaveCount(0);
    const feed = await request.get("/api/events", { params: { q: title } });
    expect((await feed.json()).total).toBe(0);
  });

  test("[E2E-06] публикация через форму и переименование через редактирование", async ({
    page
  }) => {
    await page.goto("/");
    await registerViaUi(page, uiUser("publish", "Автор публикации"));
    const title = uniqueTitle("E2E Публикация");

    const eventId = await createEventViaUi(page, { title, publish: true });
    await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();

    await page.goto("/");
    await page.getByLabel("Поиск мероприятий").fill(title);
    await page.getByRole("button", { name: "Искать" }).click();
    await expect(page.getByRole("link", { name: title })).toBeVisible();

    await page.goto(`/events/${eventId}/edit`);
    const renamed = uniqueTitle("E2E Переименовано");
    await page.getByLabel("Название").fill(renamed);
    await page.getByRole("button", { name: "Сохранить изменения" }).click();
    await expect(page.getByText("Изменения сохранены")).toBeVisible();

    await page.goto("/");
    await page.getByLabel("Поиск мероприятий").fill(renamed);
    await page.getByRole("button", { name: "Искать" }).click();
    await expect(page.getByRole("link", { name: renamed })).toBeVisible();
    await page.getByLabel("Поиск мероприятий").fill(title);
    await page.getByRole("button", { name: "Искать" }).click();
    await expect(page.getByRole("link", { name: title })).toHaveCount(0);
  });

  test("[E2E-07] бронь с карточки видна в кабинете и отменяется", async ({ page, request }) => {
    const organizer = await registerViaApi(request, "bookorg", "Автор брони");
    const event = await createEventViaApi(request, organizer, {
      title: uniqueTitle("E2E Бронь"),
      capacity: 10
    });

    await page.goto("/");
    await registerViaUi(page, uiUser("visitor", "Гость Брони"));
    await page.goto(`/events/${event.id}`);

    await page.getByRole("button", { name: "Я приду" }).click();
    await expect(page.getByRole("button", { name: "Освободить место" })).toBeVisible();
    await expect(page.getByText("Место забронировано")).toBeVisible();

    await page.goto("/account");
    const card = cardByText(page, event.title);
    await expect(card.getByText("бронь активна")).toBeVisible();
    await card.getByRole("button", { name: "Отменить" }).click();
    // Отменённая бронь уходит из списка активных броней кабинета.
    await expect(page.getByText("Броней пока нет")).toBeVisible();

    const after = await request.get(`/api/events/${event.id}`);
    expect((await after.json()).booked_count).toBe(0);
  });

  test("[E2E-08] при одном месте второй посетитель видит «Мест нет»", async ({
    page,
    browser,
    request
  }) => {
    await page.goto("/");
    await registerViaUi(page, uiUser("limitorg", "Организатор лимита"));
    const title = uniqueTitle("E2E Одно место");
    const eventId = await createEventViaUi(page, { title, capacity: "1", publish: true });

    const secondContext = await browser.newContext({ baseURL: BASE_URL, ...DESKTOP });
    const secondPage = await secondContext.newPage();
    await secondPage.goto(`${BASE_URL}/`);
    await registerViaUi(secondPage, uiUser("limitguest", "Первый гость"));
    await secondPage.goto(`${BASE_URL}/events/${eventId}`);
    await secondPage.getByRole("button", { name: "Я приду" }).click();
    await expect(secondPage.getByRole("button", { name: "Освободить место" })).toBeVisible();
    await secondContext.close();

    const guestContext = await browser.newContext({ baseURL: BASE_URL, ...DESKTOP });
    const guestPage = await guestContext.newPage();
    await guestPage.goto(`${BASE_URL}/events/${eventId}`);
    await expect(guestPage.getByRole("button", { name: "Мест нет" })).toBeDisabled();
    await guestContext.close();

    const card = await request.get(`/api/events/${eventId}`);
    expect((await card.json()).booked_count).toBe(1);
    expect((await card.json()).available_seats).toBe(0);
  });
});
