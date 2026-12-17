import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useCreateEvent, usePublishEvent } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useOpenAuth } from "../components/AuthModal";
import { EventForm, emptyForm, toPayload } from "../components/EventForm";
import { PageArt } from "../components/PageArt";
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
      <div className={styles.guestWithArt}>
        <PageArt kind="create" className={styles.guestArt} />
        <div className={styles.guestText}>
          <h1>Новое мероприятие</h1>
          <p className="muted">
            Войдите в аккаунт — и сможете создать встречу: автор становится её организатором.
          </p>
          <button type="button" className="btn btnSolid" onClick={openAuth}>
            Войти или зарегистрироваться
          </button>
        </div>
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
      <div className={styles.layout}>
        <div>
          <header className={styles.header}>
            <span className={styles.eyebrow}>Организатору</span>
            <h1>Новое мероприятие</h1>
            <p className={styles.lead}>
              Черновик виден только вам. Публикация отправляет встречу в афишу и уведомляет
              подписчиков.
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
        <aside className={styles.artAside}>
          <PageArt kind="create" />
        </aside>
      </div>
    </div>
  );
}
