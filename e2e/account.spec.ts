import { expect, test } from "@playwright/test";

import { logoutViaUi, registerViaUi, uiUser } from "./helpers";

test.describe("Личный кабинет", () => {
  test("[E2E-13] история посещений, смена имени, гостевой кабинет и страница 404", async ({
    page
  }) => {
    const user = uiUser("account", "Кабинет E2E");
    await page.goto("/");
    await registerViaUi(page, user);

    await page.goto("/account");
    await page.getByRole("button", { name: "История посещений" }).click();
    await expect(page.getByText("Тут пока пусто")).toBeVisible();

    await page.goto("/settings");
    const renamed = `Кабинет Обновлённый ${Date.now().toString(36)}`;
    await page.getByLabel("Имя").fill(renamed);
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByText("Профиль обновлён")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("link", { name: new RegExp(renamed) })).toBeVisible();

    await logoutViaUi(page);
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: "Личный кабинет" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Войти или зарегистрироваться" })).toBeVisible();

    await page.goto("/no-such-page");
    await expect(page.getByRole("heading", { name: "Страница не найдена" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Вернуться к афише" })).toBeVisible();
  });
});
