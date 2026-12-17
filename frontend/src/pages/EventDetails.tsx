import { Link, useParams } from "react-router-dom";

import {
  useBook,
  useCancelBooking,
  useEvent,
  useEvents,
  useMyBookings,
  useMySubscriptions,
  useOrganizer,
  useParticipants,
  useSubscribe,
  useToggleLike
} from "../api/hooks";
import type { EventDto } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { useAuthGate } from "../components/AuthModal";
import { EventCard, formatPrice, formatTime } from "../components/EventCard";
import { typeLabel } from "../lib/labels";
import { eventsWord, followersWord, seatsWord } from "../lib/plural";
import styles from "./EventDetails.module.css";

function formatLongDate(iso: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    weekday: "long"
  }).format(new Date(iso));
}

export function EventDetailsPage() {
  const { id } = useParams();
  const gate = useAuthGate();
  const { user } = useAuth();
  const event = useEvent(id);
  const organizer = useOrganizer(event.data?.organizer_id);
  const bookings = useMyBookings();
  const subscriptions = useMySubscriptions();
  const similar = useEvents({ event_type: event.data?.event_type });
  const like = useToggleLike();
  const book = useBook();
  const cancel = useCancelBooking();
  const subscribe = useSubscribe();
  const participants = useParticipants(
    id,
    Boolean(user && event.data && user.id === event.data.organizer_id)
  );

  if (event.isLoading) {
    return <p className="muted container">Загружаем мероприятие…</p>;
  }
  if (event.isError || !event.data) {
    return (
      <div className="container">
        <p className={styles.error}>Мероприятие не найдено</p>
        <Link to="/" className="btnPlain">
          Вернуться в афишу
        </Link>
      </div>
    );
  }

  const data = event.data;
  const activeBooking = bookings.data?.items.find(
    (item) => item.event.id === data.id && item.booking.status === "active"
  );
  const isSubscribed =
    subscriptions.data?.items.some((item) => item.organizer.id === data.organizer_id) ?? false;
  const isOwnEvent = user?.id === data.organizer_id;
  const soldOut = data.available_seats <= 0;
  const filled = Math.min(100, Math.round((data.booked_count / data.capacity) * 100));
  const others: EventDto[] =
    similar.data?.items.filter((item) => item.id !== data.id).slice(0, 3) ?? [];

  return (
    <div className="fade">
      <div className={styles.crumbs}>
        <Link to="/">Афиша</Link> <b>·</b> {typeLabel(data.event_type)} <b>·</b> {data.title}
      </div>

      <div className={styles.layout}>
        <section>
          <span className={styles.tag}>{typeLabel(data.event_type)}</span>
          <h1>{data.title}</h1>
          <div className={styles.meta}>
            <b>{formatLongDate(data.starts_at)}</b>
            <i>·</i>
            <span>{formatTime(data.starts_at)}</span>
            <i>·</i>
            <span>{data.duration_minutes} минут</span>
            <i>·</i>
            <span>{formatPrice(data.price)}</span>
          </div>

          {isOwnEvent && (
            <p style={{ margin: "0 0 14px" }}>
              <Link to={`/events/${data.id}/edit`} className="btnPlain">
                Редактировать мероприятие
              </Link>
            </p>
          )}

          <div className={styles.prose}>
            {(data.description || "Организатор ещё не добавил описание.")
              .split(/\n{2,}/)
              .map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
          </div>

          <div className={styles.organizer}>
            <Link to={`/organizers/${data.organizer_id}`} className={styles.whoLink}>
              <span className={styles.avatar}>{organizer.data?.name.charAt(0) ?? "R"}</span>
              <div className={styles.who}>
                <b>{organizer.data?.name ?? "Организатор"}</b>
                <span>
                  {organizer.data?.events_count ?? 0}{" "}
                  {eventsWord(organizer.data?.events_count ?? 0)} ·{" "}
                  {organizer.data?.followers_count ?? 0}{" "}
                  {followersWord(organizer.data?.followers_count ?? 0)}
                </span>
              </div>
            </Link>
            {!isOwnEvent && (
              <button
                type="button"
                className={`btn ${isSubscribed ? "" : "btnSolid"}`}
                onClick={() =>
                  gate(() =>
                    subscribe.mutate({
                      organizerId: data.organizer_id,
                      subscribed: Boolean(isSubscribed)
                    })
                  )
                }
              >
                {isSubscribed ? "Вы подписаны" : "Подписаться"}
              </button>
            )}
          </div>

          <div className={`${styles.panel} ${styles.details}`}>
            <h3>Детали встречи</h3>
            <div className={styles.row}>
              <span>Тип</span>
              <b>{typeLabel(data.event_type)}</b>
            </div>
            <div className={styles.row}>
              <span>Дата и начало</span>
              <b>
                {formatLongDate(data.starts_at)}, {formatTime(data.starts_at)}
              </b>
            </div>
            <div className={styles.row}>
              <span>Длительность</span>
              <b>{data.duration_minutes} минут</b>
            </div>
            <div className={styles.row}>
              <span>Вместимость</span>
              <b>
                {data.capacity} {seatsWord(data.capacity)}
              </b>
            </div>
          </div>

          {isOwnEvent && (
            <div className={`${styles.panel} ${styles.details}`}>
              <h3>Отклики на встречу</h3>
              <div className={styles.row}>
                <span>Лайков</span>
                <b>♥ {data.like_count}</b>
              </div>
              <div className={styles.row}>
                <span>Записалось</span>
                <b>
                  {data.booked_count} из {data.capacity}
                </b>
              </div>
              {participants.isLoading && <p className={styles.note}>Загружаем участников…</p>}
              {participants.data && participants.data.items.length > 0 ? (
                <ul className={styles.participants}>
                  {participants.data.items.map((person) => (
                    <li key={person.id}>{person.name}</li>
                  ))}
                </ul>
              ) : (
                !participants.isLoading && <p className={styles.note}>Пока никто не записался.</p>
              )}
            </div>
          )}
        </section>

        <aside>
          <div className={styles.cover} />

          <div className={styles.panel}>
            <h3>Стоимость и места</h3>
            <div className={styles.row}>
              <span>Цена</span>
              <b>{formatPrice(data.price)}</b>
            </div>
            <div className={styles.row}>
              <span>Свободно</span>
              <b>
                {data.available_seats} из {data.capacity}
              </b>
            </div>
            <div className={styles.bar}>
              <i style={{ width: `${Math.max(filled, 2)}%` }} />
            </div>
            <p className={styles.note}>
              {activeBooking
                ? "Место забронировано — отменить можно в личном кабинете"
                : "Бронь занимает одно место и отменяется в один клик"}
            </p>

            <div className={styles.actions}>
              {activeBooking ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => cancel.mutate(data.id)}
                  disabled={cancel.isPending}
                >
                  Освободить место
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btnSolid"
                  disabled={soldOut || book.isPending || data.status !== "published"}
                  onClick={() => gate(() => book.mutate(data.id))}
                >
                  {soldOut ? "Мест нет" : "Я приду"}
                </button>
              )}
              <button
                type="button"
                className={`btn ${styles.heart} ${data.liked_by_me ? styles.heartOn : ""}`}
                aria-label={`Нравится: ${data.like_count}`}
                aria-pressed={data.liked_by_me}
                title={`Нравится: ${data.like_count}`}
                onClick={() =>
                  gate(() => like.mutate({ eventId: data.id, liked: data.liked_by_me }))
                }
              >
                {data.liked_by_me ? "♥" : "♡"}
              </button>
            </div>

            {book.isError && <p className={styles.error}>{book.error.message}</p>}
            {like.isError && <p className={styles.error}>{like.error.message}</p>}
          </div>

          <div className={styles.panel}>
            <h3>Организатор</h3>
            <div className={styles.row}>
              <span>Проведено встреч</span>
              <b>{organizer.data?.events_count ?? 0}</b>
            </div>
            <div className={styles.row}>
              <span>Подписчиков</span>
              <b>{organizer.data?.followers_count ?? 0}</b>
            </div>
            <div className={styles.row}>
              <span>Статус</span>
              <b>{data.status === "published" ? "набор открыт" : data.status}</b>
            </div>
          </div>
        </aside>
      </div>

      {others.length > 0 && (
        <section style={{ padding: "0 56px 56px" }}>
          <div className="sectionTitle">
            <h2>Похожие встречи</h2>
          </div>
          <div className="grid3">
            {others.map((item) => (
              <EventCard key={item.id} event={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
