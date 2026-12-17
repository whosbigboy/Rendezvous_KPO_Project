import { expect, test } from "@playwright/test";

import { createEventViaApi, registerViaApi, uniqueTitle } from "./helpers";

test.describe("Афиша", () => {
  test("[E2E-01] гость видит афишу, фильтрует по типу, ищет и открывает карточку", async ({
    page,
    request
  }) => {
    const author = await registerViaApi(request, "feed", "Автор афиши");
    const music = uniqueTitle("E2E Концерт");
    const lecture = uniqueTitle("E2E Лекция");
    await createEventViaApi(request, author, { title: music, event_type: "music" });
    await createEventViaApi(request, author, { title: lecture, event_type: "lecture" });

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Свидания с городом");
    await expect(page.getByRole("heading", { name: "Популярное сейчас" })).toBeVisible();

    // Поиск по уникальному фрагменту названия оставляет только лекцию.
    const lectureToken = lecture.split(" ").slice(-1)[0] ?? lecture;
    const musicToken = music.split(" ").slice(-1)[0] ?? music;
    await page.getByLabel("Поиск мероприятий").fill(lectureToken);
    await page.getByRole("button", { name: "Искать" }).click();
    await expect(page.getByRole("link", { name: lecture })).toBeVisible();
    await expect(page.getByRole("link", { name: music })).toHaveCount(0);

    // Фильтр по типу «Музыка» вместе с поиском оставляет только концерт.
    await page.getByLabel("Поиск мероприятий").fill(musicToken);
    await page.getByRole("button", { name: "Музыка", exact: true }).click();
    await page.getByRole("button", { name: "Искать" }).click();
    await expect(page.getByRole("link", { name: music })).toBeVisible();
    await expect(page.getByRole("link", { name: lecture })).toHaveCount(0);

    await page.getByRole("link", { name: music }).click();
    await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: music, level: 1 })).toBeVisible();
  });
});
