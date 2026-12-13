import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useNotifications, useReadNotification, useUnreadCount } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useOpenAuth } from "../components/AuthModal";
import { formatTime } from "../components/EventCard";
import styles from "./Notifications.module.css";
import pageStyles from "./Page.module.css";

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(iso));
}

export function NotificationsPage() {
  const { user } = useAuth();
  const openAuth = useOpenAuth();
  const notifications = useNotifications();
  const unread = useUnreadCount();
  const read = useReadNotification();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const items = useMemo(() => {
    const list = notifications.data ?? [];
    return filter === "unread" ? list.filter((item) => !item.read_at) : list;
  }, [notifications.data, filter]);

  if (!user) {
    return (
      <div className={pageStyles.guest}>
        <h1>Уведомления</h1>
        <p className="muted">
          Здесь появятся сообщения о новых встречах организаторов, на которых вы подписаны.
        </p>
        <button type="button" className="btn btnSolid" onClick={openAuth}>
          Войти
        </button>
      </div>
    );
  }

  return (
    <div className={`${pageStyles.page} fade`}>
      <header className={pageStyles.header}>
        <span className={pageStyles.eyebrow}>Кабинет</span>
        <h1>Уведомления</h1>
        <p className={pageStyles.lead}>
          {unread.data?.unread
            ? `Непрочитанных: ${unread.data.unread}`
            : "Все уведомления прочитаны"}
        </p>
      </header>

      <div className={styles.filters}>
        <button
          type="button"
          className={`chip ${filter === "all" ? "chipActive" : ""}`}
          onClick={() => setFilter("all")}
        >
          Все
        </button>
        <button
          type="button"
          className={`chip ${filter === "unread" ? "chipActive" : ""}`}
          onClick={() => setFilter("unread")}
        >
          Непрочитанные
        </button>
      </div>

      {notifications.isLoading && <p className="muted">Загружаем…</p>}

      {items.length === 0 && (
        <div className={styles.empty}>
          <b>{filter === "unread" ? "Непрочитанных нет" : "Пока тихо"}</b>
          Подпишитесь на организатора в <Link to="/#organizers">афише</Link> — о новых встречах
          сообщим здесь.
        </div>
      )}

      {items.map((item) => (
        <article key={item.id} className={`${styles.item} ${item.read_at ? styles.read : ""}`}>
          <div className={styles.body}>
            <p>{item.message}</p>
            <span>
              {formatDate(item.created_at)}
              {item.read_at ? ` · прочитано в ${formatTime(item.read_at)}` : " · новое"}
            </span>
          </div>
          {item.event_id && (
            <Link to={`/events/${item.event_id}`} className={styles.open}>
              Открыть
            </Link>
          )}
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
    </div>
  );
}
