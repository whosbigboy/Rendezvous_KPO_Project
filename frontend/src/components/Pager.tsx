import styles from "./Pager.module.css";

type PagerProps = {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
};

/** Постраничная навигация внутри блока: страницы нумеруются с единицы. */
export function Pager({ page, pageSize, total, onChange }: PagerProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) {
    return null;
  }

  const visible: Array<number | "gap"> = [];
  let previous = 0;
  for (let number = 1; number <= pages; number += 1) {
    const keep = number === 1 || number === pages || Math.abs(number - page) <= 1;
    if (!keep) {
      continue;
    }
    if (previous !== 0 && number - previous > 1) {
      visible.push("gap");
    }
    visible.push(number);
    previous = number;
  }

  return (
    <nav className={styles.pager} aria-label="Страницы">
      <button
        type="button"
        className={styles.arrow}
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Предыдущая страница"
      >
        ←
      </button>
      {visible.map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} className={styles.gap}>
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={item === page ? styles.current : styles.page}
            aria-current={item === page ? "page" : undefined}
            onClick={() => onChange(item)}
          >
            {item}
          </button>
        )
      )}
      <button
        type="button"
        className={styles.arrow}
        onClick={() => onChange(page + 1)}
        disabled={page >= pages}
        aria-label="Следующая страница"
      >
        →
      </button>
    </nav>
  );
}
