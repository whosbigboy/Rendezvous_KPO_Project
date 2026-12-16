import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import type { ReactNode } from "react";

import { AUTH_EXPIRED_EVENT } from "../api/client";
import type { Role } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import styles from "./AuthModal.module.css";

type ModalApi = { open: () => void };

const ModalContext = createContext<ModalApi | null>(null);

/** Действие, требующее входа: гость получает окно регистрации. */
export function useAuthGate(): (action: () => void) => void {
  const { user } = useAuth();
  const modal = useContext(ModalContext);
  return useCallback(
    (action: () => void) => {
      if (user) {
        action();
        return;
      }
      modal?.open();
    },
    [user, modal]
  );
}

/** Открыть окно входа напрямую (кнопка «Войти»). */
export function useOpenAuth(): () => void {
  const modal = useContext(ModalContext);
  return useCallback(() => modal?.open(), [modal]);
}

const DEMO_PASSWORD = "rendezvous";

function AuthDialog({ onClose, notice }: { onClose: () => void; notice: string | null }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("user");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register({ email, name, password, role });
      }
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось выполнить вход");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Вход в аккаунт">
      <div className={styles.dialog}>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Закрыть">
          ×
        </button>
        <h2>Rendezvous</h2>
        <p className={styles.lead}>
          Бронь, лайки и подписки доступны после входа. Гостям открыта только афиша.
        </p>
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}

        <div className={styles.tabs}>
          <button
            type="button"
            className={mode === "login" ? styles.tabActive : styles.tab}
            onClick={() => setMode("login")}
          >
            Вход
          </button>
          <button
            type="button"
            className={mode === "register" ? styles.tabActive : styles.tab}
            onClick={() => setMode("register")}
          >
            Регистрация
          </button>
        </div>

        <form onSubmit={submit} className={styles.form}>
          {mode === "register" && (
            <>
              <label className={styles.field}>
                <span>Имя</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  minLength={1}
                  maxLength={100}
                  placeholder="Как вас представить"
                />
              </label>
              <label className={styles.field}>
                <span>Роль</span>
                <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
                  <option value="user">Посетитель</option>
                  <option value="organizer">Организатор</option>
                </select>
              </label>
            </>
          )}

          <label className={styles.field}>
            <span>E-mail</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              placeholder="you@example.com"
            />
          </label>
          <label className={styles.field}>
            <span>Пароль</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={mode === "register" ? 8 : 1}
            />
          </label>

          {error && <p className={styles.error}>{error}</p>}

          <button type="submit" className={`btn btnSolid ${styles.submit}`} disabled={pending}>
            {pending ? "Секунду…" : mode === "login" ? "Войти" : "Создать аккаунт"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { user } = useAuth();
  const wasSignedIn = useRef(false);
  wasSignedIn.current = Boolean(user);

  // Токен истёк посреди работы: окно входа открывается само с пояснением.
  useEffect(() => {
    const onExpired = () => {
      if (!wasSignedIn.current) {
        return;
      }
      setNotice("Сессия истекла — войдите снова, чтобы продолжить.");
      setOpen(true);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  const api = useMemo<ModalApi>(
    () => ({
      open: () => {
        setNotice(null);
        setOpen(true);
      }
    }),
    []
  );

  return (
    <ModalContext.Provider value={api}>
      {children}
      {isOpen && <AuthDialog notice={notice} onClose={() => setOpen(false)} />}
    </ModalContext.Provider>
  );
}
