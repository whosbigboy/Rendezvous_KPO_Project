import { expect, test } from "@playwright/test";

import {
  cardByText,
  createEventViaApi,
  registerViaApi,
  registerViaUi,
  uniqueTitle,
  uiUser
} from "./helpers";

test.describe("Лайки и подписки", () => {
  test("[E2E-09] лайк на карточке в афише и на странице встречи переключается", async ({
    page,
    request
  }) => {
    const organizer = await registerViaApi(request, "likeorg", "Автор лайка");
    const event = await createEventViaApi(request, organizer, {
      title: uniqueTitle("E2E Лайк")
    });

    await page.goto("/");
    await registerViaUi(page, uiUser("liker", "Гость с сердцем"));

    await page.goto("/");
    // Поиск сужает афишу до одной встречи, независимо от накопленных данных.
    await page.getByLabel("Поиск мероприятий").fill(event.title);
    await page.getByRole("button", { name: "Искать" }).click();
    const card = cardByText(page, event.title);
    await expect(card.getByRole("link", { name: event.title })).toBeVisible();
    await card.getByRole("button", { name: "Добавить в понравившиеся" }).click();
    await expect(card.getByRole("button", { name: "Убрать из понравившихся" })).toBeVisible();

    await page.goto(`/events/${event.id}`);
    const heart = page.getByRole("button", { name: "Нравится: 1" });
    await expect(heart).toBeVisible();
    await heart.click();
    await expect(page.getByRole("button", { name: "Нравится: 0" })).toBeVisible();
  });

  test("[E2E-10] подписка на организатора из каталога и лента «Подписки»", async ({
    page,
    request
  }) => {
    const stamp = Date.now().toString(36);
    const organizer = await registerViaApi(request, "suborg", `Автор подписки ${stamp}`);
    const event = await createEventViaApi(request, organizer, {
      title: uniqueTitle("E2E Подписка")
    });

    await page.goto("/");
    await registerViaUi(page, uiUser("subscriber", "Новый подписчик"));

    await page.goto("/organizers");
    await page.getByLabel("Поиск организаторов").fill(organizer.name);
    await page.getByRole("button", { name: "Искать" }).click();
    const orgCard = cardByText(page, organizer.name);
    await expect(orgCard).toBeVisible();
    await orgCard.getByRole("link", { name: "Смотреть" }).click();

    await expect(page).toHaveURL(new RegExp(`/organizers/${organizer.id}$`));
    await expect(page.getByRole("heading", { name: organizer.name, level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Подписаться" }).click();
    await expect(page.getByRole("button", { name: "Вы подписаны" })).toBeVisible();

    await page.goto("/organizers");
    await page.getByLabel("Поиск организаторов").fill(organizer.name);
    await page.getByRole("button", { name: "Искать" }).click();
    await expect(cardByText(page, organizer.name).getByText("1 подписчик")).toBeVisible();

    await page.goto("/");
    await page.getByRole("button", { name: "Подписки", exact: true }).click();
    await expect(page.getByRole("link", { name: event.title })).toBeVisible();
  });
});
