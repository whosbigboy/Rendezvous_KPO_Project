import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  useCancelBooking,
  useDeleteNotification,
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
import { PageArt } from "../components/PageArt";
import { Pager } from "../components/Pager";
import { EVENT_TYPES } from "../lib/eventTypes";
import { meetingsWord } from "../lib/plural";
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
  const [bookingPage, setBookingPage] = useState(1);
  const [createdPage, setCreatedPage] = useState(1);
  const [likesPage, setLikesPage] = useState(1);
  const [visitsPage, setVisitsPage] = useState(1);
  const [notifPage, setNotifPage] = useState(1);

  const bookings = useMyBookings({ limit: 10, offset: (bookingPage - 1) * 10 });
  const visits = useMyVisits({ limit: 6, offset: (visitsPage - 1) * 6 });
  const likes = useMyLikes({ limit: 6, offset: (likesPage - 1) * 6 });
  const created = useMyEvents({
    event_type: createdType || undefined,
    limit: 6,
    offset: (createdPage - 1) * 6
  });
  const summary = useMyEventsSummary();
  const notifications = useNotifications({ limit: 10, offset: (notifPage - 1) * 10 });
  const unread = useUnreadCount();
  const cancel = useCancelBooking();
  const publish = usePublishEvent();
  const read = useReadNotification();
  const removeNotification = useDeleteNotification();

  if (!user) {
    return (
      <div className={styles.guest}>
        <PageArt kind="profileGuest" className={styles.guestArt} />
        <div className={styles.guestText}>
          <h1>Личный кабинет</h1>
          <p className="muted">
            Брони, понравившиеся встречи и уведомления видны после входа. Афиша открыта всем.
          </p>
          <button type="button" className="btn btnSolid" onClick={openAuth}>
            Войти или зарегистрироваться
          </button>
        </div>
      </div>
    );
  }

  // «Создано» = встречи в афише и отменённые: черновики в счётчик не входят.
  const createdCount = (summary.data?.published ?? 0) + (summary.data?.cancelled ?? 0);
  const badge =
    createdCount > 0 ? `организатор · ${createdCount} ${meetingsWord(createdCount)}` : "посетитель";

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
            <b>{bookings.data?.total ?? 0}</b>
          </div>
          <div>
            <span>посещено</span>
            <b>{visits.data?.total ?? 0}</b>
          </div>
          <div>
            <span>понравилось</span>
            <b>{likes.data?.total ?? 0}</b>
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
            {bookings.data?.items.length === 0 && (
              <div className={styles.empty}>
                <b>Броней пока нет</b>
                Выберите встречу в <Link to="/">афише</Link> и нажмите «Я приду».
              </div>
            )}
            {bookings.data?.items.map(({ booking, event }) => (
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
            <Pager
              page={bookingPage}
              pageSize={10}
              total={bookings.data?.total ?? 0}
              onChange={setBookingPage}
            />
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
                  onClick={() => {
                    setCreatedType(item.key);
                    setCreatedPage(1);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {created.isLoading && <p className="muted">Загружаем…</p>}
            {created.isError && (
              <p className={styles.errorText}>Не удалось загрузить мероприятия</p>
            )}
            {created.data?.items.length === 0 && (
              <div className={styles.empty}>
                <b>
                  {createdType ? "По этому типу пока ничего нет" : "Здесь появятся ваши встречи"}
                </b>
                Черновики идут первыми, затем опубликованные и отменённые.
              </div>
            )}
            {created.data?.items.map((event) => (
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
            <Pager
              page={createdPage}
              pageSize={6}
              total={created.data?.total ?? 0}
              onChange={setCreatedPage}
            />
          </section>
        )}

        {tab === "likes" && (
          <section className={styles.column}>
            <h2>Понравившиеся</h2>
            {likes.data?.items.length === 0 && (
              <div className={styles.empty}>
                <b>Ваше сердце пока никем не занято</b>
                Отмечайте встречи сердечком — они появятся здесь.
              </div>
            )}
            <div className="grid3">
              {likes.data?.items.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
            <Pager
              page={likesPage}
              pageSize={6}
              total={likes.data?.total ?? 0}
              onChange={setLikesPage}
            />
          </section>
        )}

        {tab === "visits" && (
          <section className={styles.column}>
            <h2>История посещений</h2>
            {visits.data?.items.length === 0 && (
              <div className={styles.empty}>
                <b>Тут пока пусто</b>
                После прошедших встреч здесь появится история.
              </div>
            )}
            <div className="grid3">
              {visits.data?.items.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
            <Pager
              page={visitsPage}
              pageSize={6}
              total={visits.data?.total ?? 0}
              onChange={setVisitsPage}
            />
          </section>
        )}

        {tab === "notifications" && (
          <section className={styles.column}>
            <h2>Уведомления</h2>
            {notifications.data?.items.length === 0 && (
              <div className={styles.empty}>
                <b>Новых уведомлений нет</b>
                Подпишитесь на организатора — узнаете о новых встречах первыми.
              </div>
            )}
            {notifications.data?.items.map((item) => (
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
                <button
                  type="button"
                  className={styles.notificationRemove}
                  aria-label="Удалить уведомление"
                  title="Удалить"
                  onClick={() => removeNotification.mutate(item.id)}
                  disabled={removeNotification.isPending}
                >
                  ×
                </button>
              </article>
            ))}
            <Pager
              page={notifPage}
              pageSize={10}
              total={notifications.data?.total ?? 0}
              onChange={setNotifPage}
            />
          </section>
        )}
      </div>
      <PageArt kind="profile" className={styles.bottomArt} />
    </div>
  );
}
