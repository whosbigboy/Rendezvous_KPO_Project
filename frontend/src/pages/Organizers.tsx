import { useState } from "react";

import { useOrganizers } from "../api/hooks";
import type { OrganizerSort } from "../api/hooks";
import { OrganizerCard } from "../components/OrganizerCard";
import { PageArt } from "../components/PageArt";
import { Pager } from "../components/Pager";
import styles from "./Organizers.module.css";

const PAGE = 9;

const SORTS: { key: OrganizerSort; label: string }[] = [
  { key: "popular", label: "По подписчикам" },
  { key: "events", label: "По мероприятиям" },
  { key: "name_asc", label: "По алфавиту: А — Я" },
  { key: "name_desc", label: "По алфавиту: Я — А" }
];

export function OrganizersPage() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<OrganizerSort>("popular");
  const [page, setPage] = useState(1);
  const organizers = useOrganizers({
    q: query || undefined,
    sort,
    limit: PAGE,
    offset: (page - 1) * PAGE
  });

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
        <PageArt kind="organizers" className={styles.heroArt} />
      </section>

      <section className={styles.section}>
        <div className={styles.toolbar}>
          <div className={styles.sortRow} role="group" aria-label="Сортировка организаторов">
            {SORTS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`chip ${sort === item.key ? "chipActive" : ""}`}
                aria-pressed={sort === item.key}
                onClick={() => {
                  setSort(item.key);
                  setPage(1);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <form
            className={styles.search}
            onSubmit={(event) => {
              event.preventDefault();
              setQuery(draft.trim());
              setPage(1);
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
        </div>

        {organizers.isLoading && <p className="muted">Загружаем организаторов…</p>}
        {organizers.isError && <p className={styles.error}>Не удалось загрузить организаторов</p>}
        {organizers.data && organizers.data.items.length === 0 && (
          <div className={styles.empty}>
            {query
              ? "По этому имени никого не нашли — попробуйте другой запрос."
              : "Пока нет авторов с опубликованными встречами."}
          </div>
        )}

        <div className="grid3">
          {organizers.data?.items.map((organizer) => (
            <OrganizerCard key={organizer.id} organizer={organizer} />
          ))}
        </div>
        <Pager page={page} pageSize={PAGE} total={organizers.data?.total ?? 0} onChange={setPage} />
      </section>
    </div>
  );
}
