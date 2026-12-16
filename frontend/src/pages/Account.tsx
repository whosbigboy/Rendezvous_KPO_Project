import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  useCancelBooking,
  useMyBookings,
  useMyEvents,
  useMyEventsSummary,
  useMyLikes,
  useMyVisits,
  useNotifications,
  usePublishEvent,
  useReadNotification,
  useUnreadCount
} from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useOpenAuth } from "../components/AuthModal";
import { EventCard, formatPrice, formatTime } from "../components/EventCard";
import { EVENT_TYPES } from "../lib/eventTypes";
import { eventsWord } from "../lib/plural";
import styles from "./Account.module.css";

const TABS = [
  { key: "bookings", label: "Мои брони" },
  { key: "created", label: "Созданные и проведённые" },
  { key: "likes", label: "Понравившиеся" },
  { key: "visits", label: "История посещений" },
  { key: "notifications", label: "Уведомления" }
] as const;

type TabKey = (typeof TABS)[number]["key"];

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(new Date(iso));
}

export function AccountPage() {
  const { user } = useAuth();
  const openAuth = useOpenAuth();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") ?? "bookings") as TabKey;
  const [createdType, setCreatedType] = useState("");

  const bookings = useMyBookings();
  const visits = useMyVisits();
  const likes = useMyLikes();
  const created = useMyEvents({ event_type: createdType || undefined });
  const summary = useMyEventsSummary();
  const notifications = useNotifications();
  const unread = useUnreadCount();
  const cancel = useCancelBooking();
  const publish = usePublishEvent();
  const read = useReadNotification();

  if (!user) {
    return (
      <div className={styles.guest}>
        <h1>Личный кабинет</h1>
        <p className="muted">
          Брони, понравившиеся встречи и уведомления видны после входа. Афиша открыта всем.
        </p>
        <button type="button" className="btn btnSolid" onClick={openAuth}>
          Войти или зарегистрироваться
        </button>
      </div>
    );
  }

  const activeBookings = bookings.data?.filter((item) => item.booking.status === "active") ?? [];
  // «Создано» = встречи в афише и отменённые: черновики в счётчик не входят.
  const createdCount = (summary.data?.published ?? 0) + (summary.data?.cancelled ?? 0);
  const badge =
    createdCount > 0 ? `организатор · ${createdCount} ${eventsWord(createdCount)}` : "посетитель";

  return (
    <div className="fade">
      <section className={styles.profile}>
        <span className={styles.big}>{user.name.charAt(0).toUpperCase()}</span>
        <div className={styles.who}>
          <h1>{user.name}</h1>
          <span className={styles.role}>{badge}</span>
          <p className="muted">{user.email}</p>
        </div>
        <div className={styles.stats}>
          <div>
            <span>брони</span>
            <b>{activeBookings.length}</b>
          </div>
          <div>
            <span>посещено</span>
            <b>{visits.data?.length ?? 0}</b>
          </div>
          <div>
            <span>понравилось</span>
            <b>{likes.data?.length ?? 0}</b>
          </div>
          <div>
            <span>создано</span>
            <b>{createdCount}</b>
          </div>
        </div>
      </section>

      <div className={styles.tabs}>
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={tab === item.key ? styles.tabActive : styles.tab}
            onClick={() => setParams({ tab: item.key })}
          >
            {item.label}
            {item.key === "notifications" && (unread.data?.unread ?? 0) > 0 && (
              <span className={styles.counter}>{unread.data?.unread}</span>
            )}
          </button>
        ))}
      </div>

      <div className={styles.content}>
        {tab === "bookings" && (
          <section className={styles.column}>
            <h2>Мои брони</h2>
            {bookings.isLoading && <p className="muted">Загружаем…</p>}
            {bookings.data?.length === 0 && (
              <div className={styles.empty}>
                <b>Броней пока нет</b>
                Выберите встречу в <Link to="/">афише</Link> и нажмите «Я приду».
              </div>
            )}
            {bookings.data?.map(({ booking, event }) => (
              <article key={booking.id} className={styles.booking}>
                <div className={styles.thumb} />
                <div className={styles.info}>
                  <h3>
                    <Link to={`/events/${event.id}`}>{event.title}</Link>
                  </h3>
                  <p>
                    {formatDate(event.starts_at)}, {formatTime(event.starts_at)} ·{" "}
                    {formatPrice(event.price)}
                  </p>
                  <div className={styles.foot}>
                    <span className={styles.pill}>
                      {booking.status === "active" ? "бронь активна" : "отменена"}
                    </span>
                    {booking.status === "active" && (
                      <button
                        type="button"
                        className="btnPlain"
                        onClick={() => cancel.mutate(event.id)}
                        disabled={cancel.isPending}
                      >
                        Отменить
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}

        {tab === "created" && (
          <section className={styles.column}>
            <h2>Созданные и проведённые</h2>
            <div className={styles.filterRow}>
              {EVENT_TYPES.map((item) => (
                <button
                  key={item.key || "all"}
                  type="button"
                  className={`chip ${createdType === item.key ? "chipActive" : ""}`}
                  onClick={() => setCreatedType(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {created.isLoading && <p className="muted">Загружаем…</p>}
            {created.isError && (
              <p className={styles.errorText}>Не удалось загрузить мероприятия</p>
            )}
            {created.data?.length === 0 && (
              <div className={styles.empty}>
                <b>
                  {createdType ? "По этому типу пока ничего нет" : "Здесь появятся ваши встречи"}
                </b>
                Черновики идут первыми, затем опубликованные и отменённые.
              </div>
            )}
            {created.data?.map((event) => (
              <article key={event.id} className={styles.booking}>
                <div
                  className={`${styles.thumb} ${
                    event.status === "published" ? styles.thumbAlt : ""
                  }`}
                />
                <div className={styles.info}>
                  <h3>
                    <Link to={`/events/${event.id}`}>{event.title}</Link>
                  </h3>
                  <p>
                    {formatDate(event.starts_at)} · {event.booked_count} из {event.capacity} мест ·{" "}
                    {formatPrice(event.price)}
                  </p>
                  <div className={styles.foot}>
                    <span
                      className={`${styles.pill} ${
                        event.status === "draft"
                          ? styles.pillDraft
                          : event.status === "cancelled"
                            ? styles.pillCancelled
                            : ""
                      }`}
                    >
                      {event.status === "published"
                        ? "в афише"
                        : event.status === "draft"
                          ? "черновик"
                          : "отменено"}
                    </span>
                    <span className={styles.actionsRow}>
                      {event.status !== "cancelled" && (
                        <Link to={`/events/${event.id}/edit`} className="btnPlain">
                          Редактировать
                        </Link>
                      )}
                      {event.status === "draft" && (
                        <button
                          type="button"
                          className="btnPlain"
                          onClick={() => publish.mutate(event.id)}
                          disabled={publish.isPending}
                        >
                          Опубликовать
                        </button>
                      )}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}

        {tab === "likes" && (
          <section className={styles.column}>
            <h2>Понравившиеся</h2>
            {likes.data?.length === 0 && (
              <div className={styles.empty}>
                <b>Ваше сердце пока никем не занято</b>
                Отмечайте встречи сердечком — они появятся здесь.
              </div>
            )}
            <div className="grid3">
              {likes.data?.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>
        )}

        {tab === "visits" && (
          <section className={styles.column}>
            <h2>История посещений</h2>
            {visits.data?.length === 0 && (
              <div className={styles.empty}>
                <b>Тут пока пусто</b>
                После прошедших встреч здесь появится история.
              </div>
            )}
            <div className="grid3">
              {visits.data?.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>
        )}

        {tab === "notifications" && (
          <section className={styles.column}>
            <h2>Уведомления</h2>
            {notifications.data?.length === 0 && (
              <div className={styles.empty}>
                <b>Новых уведомлений нет</b>
                Подпишитесь на организатора — узнаете о новых встречах первыми.
              </div>
            )}
            {notifications.data?.map((item) => (
              <article
                key={item.id}
                className={`${styles.notification} ${item.read_at ? styles.notificationRead : ""}`}
              >
                <div>
                  <p>{item.message}</p>
                  <span>
                    {formatDate(item.created_at)}, {formatTime(item.created_at)}
                    {item.read_at ? " · прочитано" : ""}
                  </span>
                </div>
                {!item.read_at && (
                  <button
                    type="button"
                    className="btnPlain"
                    onClick={() => read.mutate(item.id)}
                    disabled={read.isPending}
                  >
                    Прочитано
                  </button>
                )}
              </article>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
