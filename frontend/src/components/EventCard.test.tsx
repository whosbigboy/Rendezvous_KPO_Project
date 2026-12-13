import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { EventDto } from "../api/types";
import { renderWithProviders } from "../test/utils";
import { EventCard } from "./EventCard";

const event: EventDto = {
  id: "9c1f0f0e-1111-4222-8333-444455556666",
  organizer_id: "0d0e0f10-1111-4222-8333-444455556666",
  title: "Python и кофе",
  description: "Разборы кода",
  event_type: "lecture",
  starts_at: "2026-12-20T19:00:00+04:00",
  duration_minutes: 120,
  capacity: 30,
  price: 300,
  status: "published",
  booked_count: 23,
  available_seats: 7,
  like_count: 4,
  liked_by_me: false
};

describe("EventCard", () => {
  it("показывает название, цену, места и тип по-русски", () => {
    renderWithProviders(<EventCard event={event} />);

    expect(screen.getByRole("link", { name: "Python и кофе" })).toBeInTheDocument();
    expect(screen.getByText("300 ₽")).toBeInTheDocument();
    expect(screen.getByText("Лекция")).toBeInTheDocument();
    expect(screen.getByText("120 мин")).toBeInTheDocument();
    expect(screen.getByText(/7/)).toBeInTheDocument();
  });

  it("различает бесплатное мероприятие", () => {
    renderWithProviders(<EventCard event={{ ...event, price: 0 }} />);

    expect(screen.getByText("Бесплатно")).toBeInTheDocument();
  });

  it("отмечает лайк пользователя", () => {
    renderWithProviders(<EventCard event={{ ...event, liked_by_me: true }} />);

    const heart = screen.getByRole("button", { name: "Убрать из понравившихся" });
    expect(heart).toHaveAttribute("aria-pressed", "true");
    expect(heart).toHaveTextContent("♥");
  });
});
