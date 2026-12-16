import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { useCancelEvent, useEvent, usePublishEvent, useUpdateEvent } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useOpenAuth } from "../components/AuthModal";
import { EventForm, formFromEvent, toPayload } from "../components/EventForm";
import type { EventFormState } from "../components/EventForm";
import { formatPrice } from "../components/EventCard";
import { PageArt } from "../components/PageArt";
import styles from "./Page.module.css";

const STATUS_LABEL: Record<string, string> = {
  draft: "черновик",
  published: "в афише",
  cancelled: "отменено"
};

export function EditEventPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const openAuth = useOpenAuth();
  const event = useEvent(id);
  const update = useUpdateEvent(id);
  const publish = usePublishEvent();
  const cancel = useCancelEvent();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!user) {
    return (
      <div className={styles.guest}>
        <h1>Редактирование встречи</h1>
        <p className="muted">Раздел доступен организатору, создавшему мероприятие.</p>
        <button type="button" className="btn btnSolid" onClick={openAuth}>
          Войти
        </button>
      </div>
    );
  }

  if (event.isLoading) {
    return <p className="muted container">Загружаем мероприятие…</p>;
  }

  if (!event.data) {
    return (
      <div className={styles.guest}>
        <h1>Мероприятие не найдено</h1>
        <Link to="/account?tab=created" className="btnPlain">
          К списку созданных
        </Link>
      </div>
    );
  }

  if (event.data.organizer_id !== user.id) {
    return (
      <div className={styles.guest}>
        <h1>Нет доступа</h1>
        <p className="muted">Менять мероприятие может только его организатор.</p>
        <Link to={`/events/${event.data.id}`} className="btnPlain">
          Открыть карточку
        </Link>
      </div>
    );
  }

  const data = event.data;
  const statusClass =
    data.status === "published"
      ? `${styles.status} ${styles.statusPublished}`
      : data.status === "cancelled"
        ? `${styles.status} ${styles.statusCancelled}`
        : styles.status;

  const save = async (form: EventFormState) => {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      await update.mutateAsync(toPayload(form));
      setNotice("Изменения сохранены");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось сохранить изменения");
    } finally {
      setPending(false);
    }
  };

  const publishNow = async () => {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      await publish.mutateAsync(data.id);
      setNotice("Мероприятие опубликовано, подписчики получили уведомление");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось опубликовать");
    } finally {
      setPending(false);
    }
  };

  const cancelEvent = async () => {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      await cancel.mutateAsync(data.id);
      setNotice("Мероприятие отменено");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось отменить");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={`${styles.page} fade`}>
      <div className={styles.layout}>
        <div>
          <header className={styles.header}>
            <span className={styles.eyebrow}>Организатору</span>
            <h1>{data.title}</h1>
            <div className={styles.meta}>
              <span className={statusClass}>{STATUS_LABEL[data.status] ?? data.status}</span>
              <span>{data.booked_count} броней</span>
              <span>{formatPrice(data.price)}</span>
              <Link to={`/events/${data.id}`}>Открыть карточку</Link>
            </div>
          </header>

          <div className={styles.card}>
            <EventForm
              initial={formFromEvent(data)}
              submitLabel="Сохранить изменения"
              pending={pending}
              error={error}
              onSubmit={(form) => void save(form)}
              secondaryAction={
                data.status === "draft"
                  ? { label: "Опубликовать", onClick: () => void publishNow(), pending }
                  : undefined
              }
            />
            {notice && <p className={styles.notice}>{notice}</p>}

            {data.status !== "cancelled" && (
              <div style={{ marginTop: 18 }}>
                <button
                  type="button"
                  className={styles.danger}
                  onClick={() => void cancelEvent()}
                  disabled={pending}
                >
                  Отменить мероприятие
                </button>
              </div>
            )}
          </div>
        </div>
        <aside className={styles.artAside}>
          <PageArt kind="create" />
        </aside>
      </div>
    </div>
  );
}
