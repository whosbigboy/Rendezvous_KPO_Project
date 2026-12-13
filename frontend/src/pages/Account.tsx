import { Link, useSearchParams } from "react-router-dom";

import {
  useCancelBooking,
  useCreatedEvents,
  useMyBookings,
  useMyLikes,
  useMyVisits,
  useNotifications,
  useReadNotification,
  useUnreadCount
} from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useOpenAuth } from "../components/AuthModal";
import { EventCard, formatPrice, formatTime } from "../components/EventCard";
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
  const { user, logout } = useAuth();
  const openAuth = useOpenAuth();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") ?? "bookings") as TabKey;

  const bookings = useMyBookings();
  const visits = useMyVisits();
  const likes = useMyLikes();
  const created = useCreatedEvents(user?.id);
  const notifications = useNotifications();
  const unread = useUnreadCount();
  const cancel = useCancelBooking();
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

  return (
    <div className="fade">
      <section className={styles.profile}>
        <span className={styles.big}>{user.name.charAt(0).toUpperCase()}</span>
        <div className={styles.who}>
          <h1>{user.name}</h1>
          <span className={styles.role}>
            {user.role === "organizer" ? "организатор" : "посетитель"}
          </span>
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
          <button type="button" className="btnPlain" onClick={logout}>
            Выйти
          </button>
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
            {user.role !== "organizer" && (
              <p className="muted">
                Раздел доступен организаторам: роль выбирается при регистрации.
              </p>
            )}
            {created.data?.length === 0 && (
              <div className={styles.empty}>
                <b>Здесь появятся ваши встречи</b>
                Опубликованное мероприятие сразу попадает в афишу.
              </div>
            )}
            {created.data?.map((event) => (
              <article key={event.id} className={styles.booking}>
                <div className={`${styles.thumb} ${styles.thumbAlt}`} />
                <div className={styles.info}>
                  <h3>
                    <Link to={`/events/${event.id}`}>{event.title}</Link>
                  </h3>
                  <p>
                    {formatDate(event.starts_at)} · {event.booked_count} из {event.capacity} мест ·{" "}
                    {formatPrice(event.price)}
                  </p>
                  <div className={styles.foot}>
                    <span className={styles.pill}>
                      {event.status === "published" ? "в афише" : event.status}
                    </span>
                    <Link to={`/events/${event.id}/edit`} className="btnPlain">
                      Редактировать
                    </Link>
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
