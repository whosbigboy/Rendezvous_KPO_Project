import { Link } from "react-router-dom";

import { useToggleLike } from "../api/hooks";
import type { EventDto } from "../api/types";
import { typeLabel } from "../lib/labels";
import { useAuthGate } from "./AuthModal";
import styles from "./EventCard.module.css";

const MONTHS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

const COVERS = [styles.coverA, styles.coverB, styles.coverC];

function hash(value: string): number {
  let result = 0;
  for (const char of value) {
    result = (result + char.charCodeAt(0)) % 997;
  }
  return result;
}

export function formatDayMonth(iso: string): { day: string; month: string } {
  const date = new Date(iso);
  return { day: String(date.getDate()).padStart(2, "0"), month: MONTHS[date.getMonth()] ?? "" };
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function formatPrice(price: number): string {
  return price === 0 ? "Бесплатно" : `${price} ₽`;
}

export function EventCard({ event }: { event: EventDto }) {
  const gate = useAuthGate();
  const toggle = useToggleLike();
  const { day, month } = formatDayMonth(event.starts_at);
  const cover = COVERS[hash(event.id) % COVERS.length] ?? styles.coverA;

  return (
    <article className={styles.card}>
      <div className={`${styles.cover} ${cover}`}>
        <span className={styles.badge}>
          <b>{day}</b>
          {month}
        </span>
        <button
          type="button"
          className={`${styles.heart} ${event.liked_by_me ? styles.heartOn : ""}`}
          aria-label={event.liked_by_me ? "Убрать из понравившихся" : "Добавить в понравившиеся"}
          aria-pressed={event.liked_by_me}
          onClick={() => gate(() => toggle.mutate({ eventId: event.id, liked: event.liked_by_me }))}
        >
          {event.liked_by_me ? "♥" : "♡"}
        </button>
        <Link
          to={`/events/${event.id}`}
          className={styles.coverLink}
          aria-hidden="true"
          tabIndex={-1}
        />
      </div>

      <div className={styles.body}>
        <h3>
          <Link to={`/events/${event.id}`}>{event.title}</Link>
        </h3>
        <div className={styles.meta}>
          <span>{typeLabel(event.event_type)}</span>
          <i>·</i>
          <span>{formatTime(event.starts_at)}</span>
          <i>·</i>
          <span>{event.duration_minutes} мин</span>
        </div>
        <div className={styles.foot}>
          <span className={styles.price}>{formatPrice(event.price)}</span>
          <span className={styles.seats}>
            <b>{event.available_seats}</b> из {event.capacity} свободно
          </span>
        </div>
      </div>
    </article>
  );
}
