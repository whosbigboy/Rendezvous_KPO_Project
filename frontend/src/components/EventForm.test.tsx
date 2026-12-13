import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { EventForm, emptyForm } from "./EventForm";

describe("EventForm", () => {
  it("отдаёт заполненные поля наверх при сохранении", async () => {
    const onSubmit = vi.fn();
    render(
      <EventForm initial={emptyForm()} submitLabel="Сохранить черновик" onSubmit={onSubmit} />
    );

    await userEvent.type(screen.getByLabelText("Название"), "Вечер разборов");
    await userEvent.clear(screen.getByLabelText("Мест"));
    await userEvent.type(screen.getByLabelText("Мест"), "12");
    await userEvent.click(screen.getByRole("button", { name: "Сохранить черновик" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const form = onSubmit.mock.calls[0]?.[0];
    expect(form.title).toBe("Вечер разборов");
    expect(form.capacity).toBe("12");
    expect(form.starts_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });

  it("показывает ошибку и блокирует повторную отправку", () => {
    render(
      <EventForm
        initial={emptyForm()}
        submitLabel="Сохранить"
        pending
        error="Мероприятие должно начинаться в будущем"
        onSubmit={() => undefined}
      />
    );

    expect(screen.getByText("Мероприятие должно начинаться в будущем")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Сохраняем…" })).toBeDisabled();
  });
});
