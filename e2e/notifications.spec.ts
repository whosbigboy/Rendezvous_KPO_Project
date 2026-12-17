import { expect, test } from "@playwright/test";

import {
  BASE_URL,
  cardByText,
  createEventViaApi,
  createEventViaUi,
  loginViaUi,
  registerViaApi,
  registerViaUi,
  uniqueTitle,
  uiUser
} from "./helpers";

const DESKTOP = { viewport: { width: 1440, height: 900 } };

test.describe("Уведомления", () => {
  test("[E2E-11] подписчик получает уведомление о новой встрече и отмечает его прочитанным", async ({
    page,
    request,
    browser
  }) => {
    const stamp = Date.now().toString(36);
    const organizer = await registerViaApi(request, "notifyorg", `Автор уведомлений ${stamp}`);
    // В каталог попадают только авторы с опубликованной встречей.
    await createEventViaApi(request, organizer, { title: uniqueTitle("E2E Первая встреча") });

    await page.goto("/");
    await registerViaUi(page, uiUser("notifysub", "Подписчик E2E"));

    await page.goto("/organizers");
    await page.getByLabel("Поиск организаторов").fill(organizer.name);
    await page.getByRole("button", { name: "Искать" }).click();
    await cardByText(page, organizer.name).getByRole("link", { name: "Смотреть" }).click();
    await page.getByRole("button", { name: "Подписаться" }).click();
    await expect(page.getByRole("button", { name: "Вы подписаны" })).toBeVisible();

    // Организатор публикует встречу через интерфейс в отдельном контексте браузера.
    const organizerContext = await browser.newContext({ baseURL: BASE_URL, ...DESKTOP });
    const organizerPage = await organizerContext.newPage();
    await organizerPage.goto(`${BASE_URL}/`);
    await loginViaUi(organizerPage, organizer.email, organizer.password);
    const title = uniqueTitle("E2E Уведомление");
    await createEventViaUi(organizerPage, { title, publish: true });
    await organizerContext.close();

    await page.goto("/");
    const bell = page.getByRole("link", { name: "Уведомления" });
    await expect(bell).toContainText("1");
    await bell.click();

    await expect(page).toHaveURL(/\/notifications$/);
    await expect(page.getByText("Непрочитанных: 1")).toBeVisible();
    const notification = cardByText(page, title);
    await expect(notification).toBeVisible();
    await expect(notification).toContainText(organizer.name);

    await notification.getByRole("button", { name: "Прочитано" }).click();
    await expect(page.getByText("Все уведомления прочитаны")).toBeVisible();
    await expect(page.getByRole("link", { name: "Уведомления" }).locator("b")).toHaveCount(0);
  });

  test("[E2E-12] отмена встречи убирает её из афиши и блокирует новые брони", async ({
    page,
    request,
    browser
  }) => {
    const stamp = Date.now().toString(36);
    const organizer = await registerViaApi(request, "cancelorg", `Автор отмены ${stamp}`);
    const event = await createEventViaApi(request, organizer, {
      title: uniqueTitle("E2E Отмена"),
      capacity: 5
    });

    await page.goto("/");
    await registerViaUi(page, uiUser("cancelguest", "Участник E2E"));
    await page.goto(`/events/${event.id}`);
    await page.getByRole("button", { name: "Я приду" }).click();
    await expect(page.getByRole("button", { name: "Освободить место" })).toBeVisible();

    const organizerContext = await browser.newContext({ baseURL: BASE_URL, ...DESKTOP });
    const organizerPage = await organizerContext.newPage();
    await organizerPage.goto(`${BASE_URL}/`);
    await loginViaUi(organizerPage, organizer.email, organizer.password);
    await organizerPage.goto(`${BASE_URL}/events/${event.id}/edit`);
    await organizerPage.getByRole("button", { name: "Отменить мероприятие" }).click();
    await expect(organizerPage.getByText("Мероприятие отменено")).toBeVisible();
    await organizerContext.close();

    await page.goto("/");
    await expect(page.getByRole("link", { name: event.title })).toHaveCount(0);

    await page.goto(`/events/${event.id}`);
    await expect(page.getByText("cancelled", { exact: true })).toBeVisible();
    // Новой записи нет: у участника с активной бронью остаётся только освобождение места.
    await expect(page.getByRole("button", { name: "Освободить место" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Я приду" })).toHaveCount(0);

    // Отдельного уведомления об отмене продукт не рассылает: участник видит статус брони в кабинете.
    await page.goto("/account");
    const booking = cardByText(page, event.title);
    await expect(booking).toBeVisible();
    await expect(booking.getByText("бронь активна")).toBeVisible();

    await page.goto("/notifications");
    await expect(page.getByText("Пока тихо")).toBeVisible();
  });
});
