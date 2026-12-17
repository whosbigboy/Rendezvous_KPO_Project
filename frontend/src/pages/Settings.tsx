import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useUpdateProfile } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import { useOpenAuth } from "../components/AuthModal";
import { PageArt } from "../components/PageArt";
import styles from "./Page.module.css";

export function SettingsPage() {
  const { user, refresh, logout } = useAuth();
  const openAuth = useOpenAuth();
  const navigate = useNavigate();
  const update = useUpdateProfile();
  const [name, setName] = useState(user?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
    }
  }, [user]);

  if (!user) {
    return (
      <div className={styles.guest}>
        <h1>Настройки профиля</h1>
        <p className="muted">Имя меняется после входа в аккаунт.</p>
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
      await update.mutateAsync({ name: name.trim() });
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
      <div className={styles.layout}>
        <div>
          <header className={styles.header}>
            <span className={styles.eyebrow}>Кабинет</span>
            <h1>Настройки профиля</h1>
            <p className={styles.lead}>
              Имя видно на странице встречи и в списках участников. Создавать мероприятия может
              любой зарегистрированный пользователь: организатором вас делают собственные встречи.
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

              {error && <p className={styles.error}>{error}</p>}
              {notice && <p className={styles.ok}>{notice}</p>}

              <div className={styles.actions}>
                <button type="submit" className="btn btnSolid" disabled={pending}>
                  {pending ? "Сохраняем…" : "Сохранить"}
                </button>
              </div>
            </form>
          </div>

          <div className={`${styles.card} ${styles.signout}`}>
            <h2>Выход из аккаунта</h2>
            <p className={styles.hint}>
              Токен будет отозван на сервере, а кеш личных данных очистится. Войти снова можно в
              любой момент.
            </p>
            <button
              type="button"
              className={`btn ${styles.signoutButton}`}
              onClick={() => {
                logout();
                navigate("/");
              }}
            >
              Выйти из аккаунта
            </button>
          </div>
        </div>
        <aside className={styles.artAside}>
          <PageArt kind="settings" />
        </aside>
      </div>
    </div>
  );
}
