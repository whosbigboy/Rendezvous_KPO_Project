import { Link, useParams } from "react-router-dom";

import { useCreatedEvents, useMySubscriptions, useOrganizer, useSubscribe } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useAuthGate } from "../components/AuthModal";
import { EventCard } from "../components/EventCard";
import styles from "./Organizer.module.css";

export function OrganizerPage() {
  const { id } = useParams();
  const gate = useAuthGate();
  const { user } = useAuth();
  const organizer = useOrganizer(id);
  const events = useCreatedEvents(id);
  const subscriptions = useMySubscriptions();
  const subscribe = useSubscribe();

  const isSubscribed = subscriptions.data?.some((item) => item.organizer.id === id);
  const isOwn = user?.id === id;

  if (organizer.isLoading) {
    return <p className="muted container">Загружаем профиль…</p>;
  }
  if (organizer.isError || !organizer.data) {
    return (
      <div className="container">
        <p>Профиль не найден</p>
        <Link to="/" className="btnPlain">
          В афишу
        </Link>
      </div>
    );
  }

  return (
    <div className="fade">
      <section className={styles.header}>
        <span className={styles.avatar}>{organizer.data.name.charAt(0).toUpperCase()}</span>
        <div>
          <h1>{organizer.data.name}</h1>
          <span className={styles.role}>организатор</span>
        </div>
        <div className={styles.stats}>
          <div>
            <span>встречи</span>
            <b>{organizer.data.events_count ?? 0}</b>
          </div>
          <div>
            <span>подписчики</span>
            <b>{organizer.data.followers_count ?? 0}</b>
          </div>
          {!isOwn && (
            <button
              type="button"
              className={`btn ${isSubscribed ? "" : "btnSolid"}`}
              onClick={() =>
                gate(() =>
                  subscribe.mutate({
                    organizerId: organizer.data.id,
                    subscribed: Boolean(isSubscribed)
                  })
                )
              }
            >
              {isSubscribed ? "Вы подписаны" : "Подписаться"}
            </button>
          )}
        </div>
      </section>

      <section className="container" style={{ paddingBottom: 56 }}>
        <div className="sectionTitle">
          <h2>Ближайшие встречи</h2>
        </div>
        {events.data?.length === 0 && <p className="muted">Опубликованных встреч пока нет.</p>}
        <div className="grid3">
          {events.data?.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </section>
    </div>
  );
}
