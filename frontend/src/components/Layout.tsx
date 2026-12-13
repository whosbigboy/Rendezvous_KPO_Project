import { Link, NavLink, Outlet } from "react-router-dom";

import { useUnreadCount } from "../api/hooks";
import { useAuth } from "../auth/AuthContext";
import styles from "./Layout.module.css";

function initials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "R";
}

export function Layout() {
  const { user, logout } = useAuth();
  const unread = useUnreadCount();
  const unreadCount = unread.data?.unread ?? 0;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <nav className={styles.nav}>
          <NavLink to="/" className={({ isActive }) => (isActive ? styles.navActive : "")}>
            Афиша
          </NavLink>
          <Link to="/#organizers">Организаторы</Link>
          <Link to="/events/new">Создать мероприятие</Link>
        </nav>

        <Link to="/" className={styles.logo}>
          Rendezvous
          <small>место встреч</small>
        </Link>

        <div className={styles.account}>
          {user ? (
            <>
              <Link
                to="/account?tab=notifications"
                className={styles.bell}
                aria-label="Уведомления"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 9a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9Z" />
                  <path d="M10 18a2 2 0 0 0 4 0" />
                </svg>
                {unreadCount > 0 && <b>{unreadCount}</b>}
              </Link>
              <Link to="/account" className={styles.user}>
                <span>{user.name}</span>
                <span className={styles.avatar}>{initials(user.name)}</span>
              </Link>
              <Link to="/settings" className={styles.settings} aria-label="Настройки профиля">
                ⚙
              </Link>
              <button type="button" className={styles.logout} onClick={logout}>
                Выйти
              </button>
            </>
          ) : (
            <Link to="/account" className={styles.avatar} aria-label="Войти в аккаунт">
              R
            </Link>
          )}
        </div>
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        <span>Rendezvous — платформа для организации массовых мероприятий</span>
        <span>Ульяновск · 2026</span>
      </footer>
    </div>
  );
}
