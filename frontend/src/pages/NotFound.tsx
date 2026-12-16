import { Link } from "react-router-dom";

import { PageArt } from "../components/PageArt";

export function NotFoundPage() {
  return (
    <div style={{ maxWidth: 760, margin: "48px auto 0", padding: "0 24px", textAlign: "center" }}>
      <h1 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 44, margin: "0 0 8px" }}>
        Страница не найдена
      </h1>
      <p style={{ color: "var(--muted)", margin: "0 0 22px" }}>
        Возможно, мероприятие сняли с афиши или ссылка устарела.
      </p>
      <Link to="/" className="btn btnSolid">
        Вернуться к афише
      </Link>
      <div style={{ marginTop: 28 }}>
        <PageArt kind="notfound" />
      </div>
    </div>
  );
}
