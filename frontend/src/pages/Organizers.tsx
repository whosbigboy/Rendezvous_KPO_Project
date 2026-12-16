import { useState } from "react";
import { Link } from "react-router-dom";

import { useOrganizers } from "../api/hooks";
import { eventsWord, followersWord } from "../lib/plural";
import styles from "./Organizers.module.css";

export function OrganizersPage() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const organizers = useOrganizers({ q: query || undefined });

  return (
    <div className="fade">
      <section className={styles.hero}>
        <div>
          <span className={styles.eyebrow}>Каталог</span>
          <h1>Организаторы</h1>
          <p>
            Авторы, которые проводят встречи в Rendezvous. Подпишитесь на интересных — новые
            мероприятия появятся у вас в уведомлениях.
          </p>
        </div>
        <form
          className={styles.search}
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(draft.trim());
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Найти организатора по имени"
            aria-label="Поиск организаторов"
          />
          <button type="submit">Искать</button>
        </form>
      </section>

      <section className={styles.section}>
        {organizers.isLoading && <p className="muted">Загружаем организаторов…</p>}
        {organizers.isError && <p className={styles.error}>Не удалось загрузить организаторов</p>}
        {organizers.data?.length === 0 && (
          <div className={styles.empty}>
            {query
              ? "По этому имени никого не нашли — попробуйте другой запрос."
              : "Пока нет авторов с опубликованными встречами."}
          </div>
        )}

        <div className="grid3">
          {organizers.data?.map((organizer) => (
            <article key={organizer.id} className={styles.card}>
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
                  <span className="muted">Открыть профиль →</span>
                  <Link to={`/organizers/${organizer.id}`} className="btnPlain">
                    Смотреть
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
