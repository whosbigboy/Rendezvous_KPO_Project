import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div style={{ maxWidth: 560, margin: "56px auto", textAlign: "center" }}>
      <h1 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 44, margin: "0 0 8px" }}>
        Страница не найдена
      </h1>
      <p style={{ color: "var(--muted)", margin: "0 0 22px" }}>
        Возможно, мероприятие сняли с афиши или ссылка устарела.
      </p>
      <Link to="/" className="btn btnSolid">
        Вернуться к афише
      </Link>
    </div>
  );
}
