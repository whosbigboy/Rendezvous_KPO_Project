import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useEvents, useOrganizers } from "../api/hooks";
import { EventCard } from "../components/EventCard";
import { OrganizerCard } from "../components/OrganizerCard";
import { PageArt } from "../components/PageArt";
import { Pager } from "../components/Pager";
import { useOpenAuth } from "../components/AuthModal";
import { useAuth } from "../auth/AuthContext";
import { EVENT_TYPES } from "../lib/eventTypes";
import styles from "./Home.module.css";

const EVENTS_PAGE = 9;
const AUTHORS_PAGE = 3;

export function HomePage() {
  const { user } = useAuth();
  const openAuth = useOpenAuth();
  const [type, setType] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [authorsPage, setAuthorsPage] = useState(1);

  // Выход из аккаунта снимает фильтр «Подписки»: подписок у гостя нет.
  useEffect(() => {
    if (!user) {
      setSubscribed(false);
    }
  }, [user]);

  const filters = useMemo(
    () => ({
      event_type: type || undefined,
      q: query || undefined,
      subscribed: subscribed || undefined,
      limit: EVENTS_PAGE,
      offset: (page - 1) * EVENTS_PAGE
    }),
    [type, query, subscribed, page]
  );
  const events = useEvents(filters);
  const showFollowed = subscribed && Boolean(user);
  const authors = useOrganizers({
    subscribed: showFollowed || undefined,
    // Популярные советуем без тех авторов, на которых уже подписаны: показываем следующих.
    exclude_subscribed: !showFollowed && user ? true : undefined,
    limit: AUTHORS_PAGE,
    offset: (authorsPage - 1) * AUTHORS_PAGE
  });

  const toggleSubscribed = () => {
    if (!user) {
      openAuth();
      return;
    }
    setSubscribed((value) => !value);
    setPage(1);
    setAuthorsPage(1);
  };

  const resetPage = () => {
    setPage(1);
    setAuthorsPage(1);
  };

  return (
    <div className="fade">
      <section className={styles.hero}>
        <PageArt kind="home" className={styles.heroArt} />
        <div>
          <h1>
            Свидания с городом: <em>встречи, на которые хочется прийти</em>
          </h1>
          <p>Небольшие лекции, музыкальные вечера и прогулки — собранные в одном афише.</p>
        </div>
      </section>

      <div className={styles.filters}>
        {EVENT_TYPES.map((item) => (
          <button
            key={item.key || "all"}
            type="button"
            className={`chip ${type === item.key ? "chipActive" : ""}`}
            onClick={() => {
              setType(item.key);
              resetPage();
            }}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className={`chip ${subscribed ? "chipActive" : ""}`}
          onClick={toggleSubscribed}
        >
          Подписки
        </button>
        {query && (
          <button
            type="button"
            className="chip"
            onClick={() => {
              setQuery("");
              resetPage();
            }}
          >
            «{query}» ×
          </button>
        )}

        <form
          className={styles.search}
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(draft.trim());
            resetPage();
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Найти мероприятие или организатора"
            aria-label="Поиск мероприятий"
          />
          <button type="submit">Искать</button>
        </form>
      </div>

      <section className={styles.section}>
        <div className="sectionTitle">
          <h2>{showFollowed ? "Встречи ваших подписок" : "Популярное сейчас"}</h2>
          <span className="muted">{events.data ? `${events.data.total} событий` : ""}</span>
        </div>

        {events.isLoading && <p className="muted">Загружаем афишу…</p>}
        {events.isError && <p className={styles.error}>Не удалось загрузить афишу</p>}
        {events.data && events.data.items.length === 0 && (
          <p className="muted">
            {subscribed
              ? "Среди ваших подписок пока нет подходящих встреч — посмотрите других авторов в каталоге."
              : "По этому фильтру пока ничего нет — попробуйте другой."}
          </p>
        )}

        <div className="grid3">
          {events.data?.items.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
        <Pager
          page={page}
          pageSize={EVENTS_PAGE}
          total={events.data?.total ?? 0}
          onChange={setPage}
        />
      </section>

      <div className="divider">
        <span>❦</span>
      </div>

      <section id="organizers" className={styles.section}>
        <div className="sectionTitle">
          <h2>
            {showFollowed ? "Организаторы, на которых вы подписаны" : "Популярные организаторы"}
          </h2>
          {showFollowed && (
            <Link to="/organizers" className={styles.moreLink}>
              Посмотреть других организаторов
            </Link>
          )}
        </div>

        {authors.isLoading && <p className="muted">Загружаем организаторов…</p>}
        {authors.data && authors.data.items.length === 0 && (
          <p className="muted">
            {showFollowed
              ? "Вы пока ни на кого не подписаны — загляните в каталог организаторов."
              : user
                ? "Вы подписаны на всех авторов каталога — новых предложений пока нет."
                : "Пока нет авторов с опубликованными встречами."}
          </p>
        )}

        <div className="grid3">
          {authors.data?.items.map((organizer) => (
            <OrganizerCard key={organizer.id} organizer={organizer} />
          ))}
        </div>
        <Pager
          page={authorsPage}
          pageSize={AUTHORS_PAGE}
          total={authors.data?.total ?? 0}
          onChange={setAuthorsPage}
        />
      </section>
    </div>
  );
}
