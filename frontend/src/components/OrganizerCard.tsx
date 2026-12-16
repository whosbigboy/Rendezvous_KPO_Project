import { Link } from "react-router-dom";

import { useMySubscriptions, useSubscribe } from "../api/hooks";
import type { OrganizerDto } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { eventsWord, followersWord } from "../lib/plural";
import { useAuthGate } from "./AuthModal";
import styles from "./OrganizerCard.module.css";

/** Карточка автора: счётчики, переход в профиль и кнопка подписки. */
export function OrganizerCard({ organizer }: { organizer: OrganizerDto }) {
  const { user } = useAuth();
  const gate = useAuthGate();
  const subscriptions = useMySubscriptions();
  const subscribe = useSubscribe();
  const isSubscribed =
    subscriptions.data?.items.some((item) => item.organizer.id === organizer.id) ?? false;
  const isOwn = user?.id === organizer.id;

  return (
    <article className={styles.card}>
      <div className={styles.cover} />
      <div className={styles.body}>
        <h3>{organizer.name}</h3>
        <div className={styles.meta}>
          <span>
            {organizer.events_count ?? 0} {eventsWord(organizer.events_count ?? 0)}
          </span>
          <i>·</i>
          <span>
            {organizer.followers_count ?? 0} {followersWord(organizer.followers_count ?? 0)}
          </span>
        </div>
        <div className={styles.foot}>
          {!isOwn ? (
            <button
              type="button"
              className={`btn ${isSubscribed ? "" : "btnSolid"} ${styles.subscribe}`}
              onClick={() =>
                gate(() =>
                  subscribe.mutate({
                    organizerId: organizer.id,
                    subscribed: isSubscribed
                  })
                )
              }
              disabled={subscribe.isPending}
            >
              {isSubscribed ? "Вы подписаны" : "Подписаться"}
            </button>
          ) : (
            <span className="muted">это вы</span>
          )}
          <Link to={`/organizers/${organizer.id}`} className="btnPlain">
            Смотреть
          </Link>
        </div>
      </div>
    </article>
  );
}
