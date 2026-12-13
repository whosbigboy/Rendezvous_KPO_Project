import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useEvents, useOrganizers } from "../api/hooks";
import { EventCard } from "../components/EventCard";
import { eventsWord, followersWord } from "../lib/plural";
import styles from "./Home.module.css";

const TYPES = [
  { key: "", label: "Все" },
  { key: "lecture", label: "Лекции" },
  { key: "music", label: "Музыка" },
  { key: "walk", label: "Прогулки" },
  { key: "workshop", label: "Мастер-классы" }
];

export function HomePage() {
  const [type, setType] = useState("");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");

  const filters = useMemo(
    () => ({ event_type: type || undefined, q: query || undefined }),
    [type, query]
  );
  const events = useEvents(filters);
  const organizers = useOrganizers();

  return (
    <div className="fade">
      <section className={styles.hero}>
        <div>
          <h1>
            Свидания с городом: <em>встречи, на которые хочется прийти</em>
          </h1>
          <p>Небольшие лекции, музыкальные вечера и прогулки — собранные в одном афише.</p>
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
            placeholder="Найти мероприятие, тему или организатора"
            aria-label="Поиск мероприятий"
          />
          <button type="submit">Искать</button>
        </form>
      </section>

      <div className={styles.filters}>
        {TYPES.map((item) => (
          <button
            key={item.key || "all"}
            type="button"
            className={`chip ${type === item.key ? "chipActive" : ""}`}
            onClick={() => setType(item.key)}
          >
            {item.label}
          </button>
        ))}
        {query && (
          <button type="button" className="chip" onClick={() => setQuery("")}>
            «{query}» ×
          </button>
        )}
      </div>

      <section className={styles.section}>
        <div className="sectionTitle">
          <h2>Популярное сейчас</h2>
          <span className="muted">{events.data ? `${events.data.length} событий` : ""}</span>
        </div>

        {events.isLoading && <p className="muted">Загружаем афишу…</p>}
        {events.isError && <p className={styles.error}>Не удалось загрузить афишу</p>}
        {events.data && events.data.length === 0 && (
          <p className="muted">По этому фильтру пока ничего нет — попробуйте другой.</p>
        )}

        <div className="grid3">
          {events.data?.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </section>

      <div className="divider">
        <span>❦</span>
      </div>

      <section id="organizers" className={styles.section}>
        <div className="sectionTitle">
          <h2>Организаторы, за которыми следят</h2>
        </div>

        {organizers.isLoading && <p className="muted">Загружаем организаторов…</p>}
        {organizers.data && organizers.data.length === 0 && (
          <p className="muted">Пока нет организаторов с опубликованными встречами.</p>
        )}

        <div className="grid3">
          {organizers.data?.map((organizer) => (
            <article key={organizer.id} className={styles.organizer}>
              <div className={styles.organizerCover} />
              <div className={styles.organizerBody}>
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
                <div className={styles.organizerFoot}>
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
