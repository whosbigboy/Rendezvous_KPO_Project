import { useState } from "react";
import type { FormEvent } from "react";

import type { EventDto } from "../api/types";
import type { EventPayload } from "../api/hooks";
import styles from "./EventForm.module.css";

export type EventFormState = {
  title: string;
  description: string;
  event_type: string;
  starts_at: string;
  duration_minutes: string;
  capacity: string;
  price: string;
};

const TYPES = [
  { value: "lecture", label: "Лекция" },
  { value: "music", label: "Музыка" },
  { value: "walk", label: "Прогулка" },
  { value: "workshop", label: "Мастер-класс" },
  { value: "other", label: "Другое" }
];

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function emptyForm(): EventFormState {
  const start = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  start.setHours(19, 0, 0, 0);
  return {
    title: "",
    description: "",
    event_type: "lecture",
    starts_at: toLocalInput(start.toISOString()),
    duration_minutes: "90",
    capacity: "20",
    price: "0"
  };
}

export function formFromEvent(event: EventDto): EventFormState {
  return {
    title: event.title,
    description: event.description,
    event_type: event.event_type,
    starts_at: toLocalInput(event.starts_at),
    duration_minutes: String(event.duration_minutes),
    capacity: String(event.capacity),
    price: String(event.price)
  };
}

export function toPayload(form: EventFormState): EventPayload {
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    event_type: form.event_type,
    starts_at: new Date(form.starts_at).toISOString(),
    duration_minutes: Number(form.duration_minutes),
    capacity: Number(form.capacity),
    price: Number(form.price)
  };
}

type Props = {
  initial: EventFormState;
  submitLabel: string;
  pending?: boolean;
  error?: string | null;
  onSubmit: (form: EventFormState) => void;
  secondaryAction?: {
    label: string;
    onClick: (form: EventFormState) => void;
    pending?: boolean;
  };
};

export function EventForm({
  initial,
  submitLabel,
  pending = false,
  error,
  onSubmit,
  secondaryAction
}: Props) {
  const [form, setForm] = useState<EventFormState>(initial);

  const update = (key: keyof EventFormState) => (value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(form);
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className={styles.field}>
        <span>Название</span>
        <input
          value={form.title}
          onChange={(event) => update("title")(event.target.value)}
          required
          maxLength={200}
          placeholder="Например, «Python и кофе: вечер разборов кода»"
        />
      </label>

      <div className={styles.row}>
        <label className={styles.field}>
          <span>Тип</span>
          <select
            value={form.event_type}
            onChange={(event) => update("event_type")(event.target.value)}
          >
            {TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.field}>
          <span>Дата и время</span>
          <input
            type="datetime-local"
            value={form.starts_at}
            onChange={(event) => update("starts_at")(event.target.value)}
            required
          />
        </label>
      </div>

      <div className={styles.row}>
        <label className={styles.field}>
          <span>Длительность, минут</span>
          <input
            type="number"
            min={15}
            max={1440}
            value={form.duration_minutes}
            onChange={(event) => update("duration_minutes")(event.target.value)}
            required
          />
        </label>

        <label className={styles.field}>
          <span>Мест</span>
          <input
            type="number"
            min={1}
            max={100000}
            value={form.capacity}
            onChange={(event) => update("capacity")(event.target.value)}
            required
          />
        </label>

        <label className={styles.field}>
          <span>Цена, ₽ (0 — бесплатно)</span>
          <input
            type="number"
            min={0}
            max={1000000}
            value={form.price}
            onChange={(event) => update("price")(event.target.value)}
            required
          />
        </label>
      </div>

      <label className={styles.field}>
        <span>Описание</span>
        <textarea
          value={form.description}
          onChange={(event) => update("description")(event.target.value)}
          rows={7}
          maxLength={5000}
          placeholder="Что будет на встрече, для кого она и что взять с собой"
        />
      </label>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.actions}>
        <button type="submit" className="btn btnSolid" disabled={pending}>
          {pending ? "Сохраняем…" : submitLabel}
        </button>
        {secondaryAction && (
          <button
            type="button"
            className="btn"
            onClick={() => secondaryAction.onClick(form)}
            disabled={secondaryAction.pending}
          >
            {secondaryAction.label}
          </button>
        )}
      </div>
    </form>
  );
}
