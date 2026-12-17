import { request } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";

/** Ждёт, пока API за прокси начнёт отвечать 200, чтобы тесты не падали на старте стека. */
export default async function globalSetup(): Promise<void> {
  const context = await request.newContext({ baseURL });
  const deadline = Date.now() + 60_000;
  let lastError = "нет ответа";

  while (Date.now() < deadline) {
    try {
      const response = await context.get("/api/events");
      if (response.ok()) {
        await context.dispose();
        return;
      }
      lastError = `статус ${response.status()}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  await context.dispose();
  throw new Error(`Стек не поднят на ${baseURL} (${lastError}). Выполните npm run e2e:up.`);
}
