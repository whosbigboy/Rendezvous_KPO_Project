import { useEffect, useState } from "react";

import { useUpdateProfile } from "../api/hooks";
import type { Role } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { useOpenAuth } from "../components/AuthModal";
import styles from "./Page.module.css";

export function SettingsPage() {
  const { user, refresh } = useAuth();
  const openAuth = useOpenAuth();
  const update = useUpdateProfile();
  const [name, setName] = useState(user?.name ?? "");
  const [role, setRole] = useState<Role>(user?.role ?? "user");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setRole(user.role);
    }
  }, [user]);

  if (!user) {
    return (
      <div className={styles.guest}>
        <h1>Настройки профиля</h1>
        <p className="muted">Имя и роль меняются после входа в аккаунт.</p>
        <button type="button" className="btn btnSolid" onClick={openAuth}>
          Войти
        </button>
      </div>
    );
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      await update.mutateAsync({ name: name.trim(), role });
      await refresh();
      setNotice("Профиль обновлён");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось сохранить профиль");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={`${styles.page} fade`}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Кабинет</span>
        <h1>Настройки профиля</h1>
        <p className={styles.lead}>
          Имя видно на странице встречи и в списках участников. Роль определяет, можете ли вы
          создавать мероприятия.
        </p>
      </header>

      <div className={styles.card}>
        <form className={styles.form} onSubmit={save}>
          <label className={styles.field}>
            <span>E-mail</span>
            <input value={user.email ?? ""} disabled />
          </label>

          <label className={styles.field}>
            <span>Имя</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={1}
              maxLength={100}
            />
          </label>

          <label className={styles.field}>
            <span>Роль</span>
            <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
              <option value="user">Посетитель</option>
              <option value="organizer">Организатор</option>
            </select>
          </label>

          <p className={styles.hint}>
            Организатор с опубликованными встречами не может стать посетителем — сначала отмените
            мероприятия.
          </p>

          {error && <p className={styles.error}>{error}</p>}
          {notice && <p className={styles.ok}>{notice}</p>}

          <div className={styles.actions}>
            <button type="submit" className="btn btnSolid" disabled={pending}>
              {pending ? "Сохраняем…" : "Сохранить"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
