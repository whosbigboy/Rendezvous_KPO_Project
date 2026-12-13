import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useCreateEvent, usePublishEvent } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useOpenAuth } from "../components/AuthModal";
import { EventForm, emptyForm, toPayload } from "../components/EventForm";
import type { EventFormState } from "../components/EventForm";
import styles from "./Page.module.css";

export function CreateEventPage() {
  const { user } = useAuth();
  const openAuth = useOpenAuth();
  const navigate = useNavigate();
  const create = useCreateEvent();
  const publish = usePublishEvent();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!user) {
    return (
      <div className={styles.guest}>
        <h1>Новое мероприятие</h1>
        <p className="muted">Создавать встречи могут зарегистрированные организаторы.</p>
        <button type="button" className="btn btnSolid" onClick={openAuth}>
          Войти или зарегистрироваться
        </button>
      </div>
    );
  }

  if (user.role !== "organizer") {
    return (
      <div className={styles.guest}>
        <h1>Нужна роль организатора</h1>
        <p className="muted">
          Вы вошли как посетитель. Роль меняется в настройках профиля — после этого форма создания
          откроется.
        </p>
        <Link to="/settings" className="btn btnSolid">
          Перейти в настройки
        </Link>
      </div>
    );
  }

  const submit = async (form: EventFormState, publishNow: boolean) => {
    setPending(true);
    setError(null);
    try {
      const created = await create.mutateAsync(toPayload(form));
      if (publishNow) {
        await publish.mutateAsync(created.id);
      }
      navigate(`/events/${created.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось сохранить мероприятие");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={`${styles.page} fade`}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Организатору</span>
        <h1>Новое мероприятие</h1>
        <p className={styles.lead}>
          Черновик виден только вам. Публикация отправляет встречу в афишу и уведомляет подписчиков.
        </p>
      </header>

      <div className={styles.card}>
        <EventForm
          initial={emptyForm()}
          submitLabel="Сохранить черновик"
          pending={pending}
          error={error}
          onSubmit={(form) => void submit(form, false)}
          secondaryAction={{
            label: "Сохранить и опубликовать",
            onClick: (form) => void submit(form, true),
            pending
          }}
        />
      </div>
    </div>
  );
}
