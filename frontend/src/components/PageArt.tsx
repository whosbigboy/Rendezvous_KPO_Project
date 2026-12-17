import type { ReactElement } from "react";

import styles from "./PageArt.module.css";

/**
 * Декоративные SVG-рисунки в палитре сайта: по одному мотиву на страницу.
 * Все они чисто декоративные: скрыты от скринридеров и не перехватывают клики.
 */
export type ArtKind =
  | "home"
  | "create"
  | "settings"
  | "notifications"
  | "organizers"
  | "profile"
  | "profileGuest"
  | "organizer"
  | "notfound";

const C = {
  cream: "#fdf7f2",
  peach50: "#fbf0e7",
  peach100: "#f8e6d8",
  peach200: "#f0cfba",
  skin: "#e8b79c",
  accent: "#c4795a",
  dark: "#a9603f",
  ink: "#2f2a26",
  line: "#ecdfd4",
  paper: "#ffffff"
};

const soft = {
  fill: "none",
  stroke: C.peach200,
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const
};

function Star({
  x,
  y,
  r = 8,
  fill = C.peach200
}: {
  x: number;
  y: number;
  r?: number;
  fill?: string;
}) {
  return (
    <path
      d={`M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z`}
      fill={fill}
    />
  );
}

function Leaf({
  x,
  y,
  rotate,
  scale = 1
}: {
  x: number;
  y: number;
  rotate: number;
  scale?: number;
}) {
  return (
    <path
      d={`M${x} ${y} C${x + 12 * scale} ${y - 12 * scale} ${x + 28 * scale} ${y - 10 * scale} ${x + 34 * scale} ${y} C${x + 24 * scale} ${y + 10 * scale} ${x + 10 * scale} ${y + 8 * scale} ${x} ${y} Z`}
      fill={C.peach200}
      stroke={C.dark}
      strokeWidth={1.5}
      transform={`rotate(${rotate} ${x} ${y})`}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Афиша: фонарь, солнце и арка справа вверху hero                     */
/* ------------------------------------------------------------------ */
function HomeArt() {
  return (
    <svg viewBox="0 0 360 250" className={styles.art} aria-hidden="true">
      {/* арка */}
      <path
        d="M60 232 V128 A74 74 0 0 1 208 128 V232 Z"
        fill={C.peach100}
        stroke={C.peach200}
        strokeWidth={2}
      />
      <path
        d="M84 232 V136 A50 50 0 0 1 184 136 V232"
        fill={C.cream}
        stroke={C.peach200}
        strokeWidth={2}
      />
      <path
        d="M108 232 V150 A26 26 0 0 1 160 150 V232"
        fill="none"
        stroke={C.skin}
        strokeWidth={2}
        strokeDasharray="3 6"
      />

      {/* солнце с лучами */}
      <circle cx="278" cy="92" r="46" fill="#fdeee0" stroke={C.peach200} strokeWidth={2} />
      <circle
        cx="278"
        cy="92"
        r="60"
        fill="none"
        stroke={C.skin}
        strokeWidth={2}
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      <circle cx="278" cy="92" r="18" fill={C.peach200} />

      {/* фонари на нитях */}
      <g>
        <path d="M104 4 V40" fill="none" stroke={C.dark} strokeWidth={1.5} />
        <rect x="95" y="34" width="18" height="7" rx="2.5" fill={C.dark} />
        <path
          d="M86 41 H122 L130 56 L122 92 H86 L78 56 Z"
          fill={C.accent}
          stroke={C.dark}
          strokeWidth={1.5}
        />
        <ellipse cx="104" cy="66" rx="6" ry="12" fill={C.cream} opacity={0.85} />
      </g>
      <g transform="translate(60 12) scale(0.78)">
        <path d="M104 4 V40" fill="none" stroke={C.dark} strokeWidth={1.8} />
        <rect x="95" y="34" width="18" height="7" rx="2.5" fill={C.dark} />
        <path
          d="M86 41 H122 L130 56 L122 92 H86 L78 56 Z"
          fill={C.peach200}
          stroke={C.dark}
          strokeWidth={1.8}
        />
        <ellipse cx="104" cy="66" rx="6" ry="12" fill={C.cream} opacity={0.9} />
      </g>

      {/* ветка с листьями из-под арки */}
      <path
        d="M34 242 C64 206 96 198 134 220"
        fill="none"
        stroke={C.dark}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Leaf x={56} y={222} rotate={-150} scale={0.8} />
      <Leaf x={82} y={208} rotate={-40} scale={0.9} />
      <Leaf x={108} y={208} rotate={-30} scale={0.85} />
      <Leaf x={128} y={218} rotate={-70} scale={0.7} />

      {/* пунктирная дуга и звёздочки */}
      <path d="M214 28 C244 10 292 12 324 36" {...soft} strokeDasharray="1 8" />
      <Star x={338} y={46} r={9} fill={C.accent} />
      <Star x={236} y={150} r={7} />
      <Star x={318} y={168} r={5} />
      <path d="M30 234 H338" stroke={C.line} strokeWidth={2} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Создание мероприятия: окно-арка, календарь, карандаш, ветка          */
/* ------------------------------------------------------------------ */
function CreateArt() {
  return (
    <svg viewBox="0 0 320 640" className={styles.art} aria-hidden="true">
      <path
        d="M36 612 V150 A124 124 0 0 1 284 150 V612 Z"
        fill={C.cream}
        stroke={C.line}
        strokeWidth={2}
      />
      <path d="M58 598 V154 A102 102 0 0 1 262 154 V598" {...soft} strokeDasharray="2 8" />

      {/* календарь */}
      <rect
        x="90"
        y="118"
        width="140"
        height="190"
        rx="14"
        fill={C.paper}
        stroke={C.peach200}
        strokeWidth={2}
      />
      <path d="M90 132 a14 14 0 0 1 14 -14 H216 a14 14 0 0 1 14 14 V164 H90 Z" fill={C.accent} />
      <circle cx="116" cy="118" r="7" fill={C.cream} stroke={C.dark} strokeWidth={2} />
      <circle cx="204" cy="118" r="7" fill={C.cream} stroke={C.dark} strokeWidth={2} />
      <rect x="108" y="134" width="48" height="6" rx="3" fill={C.cream} opacity={0.9} />
      <rect x="168" y="134" width="34" height="6" rx="3" fill={C.cream} opacity={0.55} />
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2, 3].map((col) => (
          <circle
            key={`${row}-${col}`}
            cx={118 + col * 28}
            cy={196 + row * 28}
            r={row === 2 && col === 2 ? 8 : 4}
            fill={row === 2 && col === 2 ? C.accent : C.peach200}
          />
        ))
      )}

      {/* карандаш */}
      <g transform="translate(160 404) rotate(-28)">
        <rect
          x="-88"
          y="-9"
          width="18"
          height="18"
          rx="4"
          fill={C.accent}
          stroke={C.dark}
          strokeWidth={2}
        />
        <rect
          x="-70"
          y="-9"
          width="122"
          height="18"
          rx="4"
          fill={C.skin}
          stroke={C.dark}
          strokeWidth={2}
        />
        <path d="M52 -9 L84 0 L52 9 Z" fill={C.peach100} stroke={C.dark} strokeWidth={2} />
        <path d="M74 -4 L84 0 L74 4 Z" fill={C.ink} />
        <path d="M-70 -3 H30" fill="none" stroke={C.dark} strokeWidth={1.5} opacity={0.5} />
      </g>

      {/* ветка справа */}
      <path
        d="M240 566 C256 500 250 430 262 356"
        fill="none"
        stroke={C.dark}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Leaf x={250} y={508} rotate={20} scale={0.85} />
      <Leaf x={254} y={470} rotate={-140} scale={0.8} />
      <Leaf x={252} y={430} rotate={15} scale={0.8} />
      <Leaf x={258} y={392} rotate={-145} scale={0.7} />
      <Leaf x={260} y={360} rotate={5} scale={0.6} />

      {/* нижние дуги и искры */}
      <path d="M96 600 A64 40 0 0 1 224 600" {...soft} />
      <path d="M116 600 A44 26 0 0 1 204 600" {...soft} strokeDasharray="2 7" />
      <Star x={96} y={86} r={10} fill={C.peach200} />
      <Star x={224} y={84} r={7} fill={C.accent} />
      <Star x={80} y={474} r={7} />
      <circle cx="256" cy="300" r="4" fill={C.skin} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Настройки: ключ, растение в горшке, окно-арка                       */
/* ------------------------------------------------------------------ */
function SettingsArt() {
  return (
    <svg viewBox="0 0 320 640" className={styles.art} aria-hidden="true">
      <path
        d="M60 612 V176 A100 100 0 0 1 260 176 V612 Z"
        fill={C.cream}
        stroke={C.line}
        strokeWidth={2}
      />
      <path d="M80 598 V180 A80 80 0 0 1 240 180 V598" {...soft} strokeDasharray="2 8" />

      {/* ключ */}
      <g transform="translate(136 176) rotate(38)">
        <rect
          x="44"
          y="-10"
          width="126"
          height="20"
          rx="7"
          fill={C.peach100}
          stroke={C.accent}
          strokeWidth={2.5}
        />
        <rect
          x="128"
          y="10"
          width="14"
          height="24"
          rx="3"
          fill={C.peach200}
          stroke={C.accent}
          strokeWidth={2}
        />
        <rect
          x="98"
          y="10"
          width="14"
          height="32"
          rx="3"
          fill={C.peach200}
          stroke={C.accent}
          strokeWidth={2}
        />
      </g>
      <circle cx="136" cy="176" r="46" fill={C.peach100} stroke={C.accent} strokeWidth={2.5} />
      <circle cx="136" cy="176" r="30" fill={C.cream} stroke={C.peach200} strokeWidth={2} />
      <circle cx="136" cy="176" r="13" fill={C.peach200} />

      {/* растение */}
      <g transform="translate(0 18)">
        <path
          d="M120 462 C112 424 98 410 82 404 C88 426 100 450 118 468 Z"
          fill={C.peach200}
          stroke={C.dark}
          strokeWidth={2}
        />
        <path
          d="M122 462 C128 420 142 400 160 392 C152 418 142 446 124 470 Z"
          fill={C.skin}
          stroke={C.dark}
          strokeWidth={2}
        />
        <path
          d="M124 464 C130 444 150 424 178 420 C170 442 152 460 128 472 Z"
          fill={C.peach200}
          stroke={C.dark}
          strokeWidth={2}
        />
        <path
          d="M118 466 C100 450 80 444 58 448 C70 464 92 474 116 476 Z"
          fill={C.skin}
          stroke={C.dark}
          strokeWidth={2}
        />
        <path d="M100 472 H148 L140 524 H110 Z" fill={C.accent} stroke={C.dark} strokeWidth={2} />
        <rect x="94" y="462" width="60" height="12" rx="5" fill={C.dark} />
      </g>

      {/* искры и линии */}
      <Star x={226} y={126} r={9} fill={C.accent} />
      <Star x={92} y={102} r={6} />
      <circle cx="240" cy="448" r="4" fill={C.skin} />
      <circle cx="84" cy="562" r="4" fill={C.peach200} />
      <path d="M112 588 H208" {...soft} strokeDasharray="1 8" />
      <path d="M132 604 H188" {...soft} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Уведомления: конверт, колокольчик, птицы, почтовый штемпель           */
/* ------------------------------------------------------------------ */
function NotificationsArt() {
  return (
    <svg viewBox="0 0 320 640" className={styles.art} aria-hidden="true">
      <path
        d="M60 612 V176 A100 100 0 0 1 260 176 V612 Z"
        fill={C.cream}
        stroke={C.line}
        strokeWidth={2}
      />
      <path d="M80 598 V180 A80 80 0 0 1 240 180 V598" {...soft} strokeDasharray="2 8" />

      {/* птицы */}
      <path
        d="M96 98 q14 -18 28 0 q14 -18 28 0"
        fill="none"
        stroke={C.dark}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <path
        d="M132 76 q9 -12 18 0 q9 -12 18 0"
        fill="none"
        stroke={C.accent}
        strokeWidth={2}
        strokeLinecap="round"
      />

      {/* конверт */}
      <g transform="translate(160 222) rotate(-6)">
        <rect
          x="-84"
          y="-54"
          width="168"
          height="108"
          rx="12"
          fill={C.paper}
          stroke={C.accent}
          strokeWidth={2.5}
        />
        <path
          d="M-84 -54 L0 10 L84 -54"
          fill={C.peach100}
          stroke={C.accent}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <path d="M-84 54 L-26 6 M84 54 L26 6" fill="none" stroke={C.peach200} strokeWidth={2} />
        <circle cx="0" cy="12" r="15" fill={C.accent} />
        <circle cx="0" cy="12" r="6" fill={C.peach100} />
      </g>

      {/* штемпель */}
      <circle
        cx="224"
        cy="146"
        r="26"
        fill="none"
        stroke={C.skin}
        strokeWidth={2}
        strokeDasharray="3 5"
      />
      <path
        d="M252 146 q10 -8 20 0 t20 0"
        fill="none"
        stroke={C.skin}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <path
        d="M252 158 q10 -8 20 0 t20 0"
        fill="none"
        stroke={C.skin}
        strokeWidth={2}
        strokeLinecap="round"
        opacity={0.7}
      />

      {/* колокольчик */}
      <g transform="translate(196 432)">
        <circle cx="0" cy="-44" r="7" fill="none" stroke={C.dark} strokeWidth={2.5} />
        <path
          d="M-36 10 a36 36 0 0 1 72 0 c0 15 7 21 14 28 h-100 c7 -7 14 -13 14 -28 z"
          fill={C.peach100}
          stroke={C.dark}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <path d="M-24 38 H24" fill="none" stroke={C.accent} strokeWidth={2} />
        <circle cx="0" cy="46" r="8" fill={C.accent} />
      </g>

      <Star x={100} y={330} r={9} fill={C.accent} />
      <Star x={78} y={452} r={7} fill={C.peach200} />
      <circle cx="128" cy="516" r="4" fill={C.skin} />
      <path d="M96 590 A64 40 0 0 1 224 590" {...soft} />
      <path d="M116 590 A44 24 0 0 1 204 590" {...soft} strokeDasharray="2 7" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Каталог организаторов: арка с аватарами и лавровые ветви             */
/* ------------------------------------------------------------------ */
function OrganizersArt() {
  return (
    <svg viewBox="0 0 320 180" className={styles.art} aria-hidden="true">
      <path
        d="M56 166 V94 A60 60 0 0 1 176 94 V166 Z"
        fill={C.peach100}
        stroke={C.peach200}
        strokeWidth={2}
      />
      <path
        d="M74 166 V100 A42 42 0 0 1 158 100 V166"
        fill={C.cream}
        stroke={C.peach200}
        strokeWidth={2}
      />

      {/* центральный аватар */}
      <circle cx="116" cy="98" r="28" fill={C.paper} stroke={C.accent} strokeWidth={2} />
      <circle cx="116" cy="89" r="9" fill={C.skin} />
      <path d="M98 118 a18 14 0 0 1 36 0 z" fill={C.skin} />

      {/* боковые */}
      <circle cx="72" cy="128" r="20" fill={C.paper} stroke={C.peach200} strokeWidth={2} />
      <circle cx="72" cy="122" r="6" fill={C.peach200} />
      <path d="M60 140 a12 10 0 0 1 24 0 z" fill={C.peach200} />
      <circle cx="160" cy="128" r="20" fill={C.paper} stroke={C.peach200} strokeWidth={2} />
      <circle cx="160" cy="122" r="6" fill={C.peach200} />
      <path d="M148 140 a12 10 0 0 1 24 0 z" fill={C.peach200} />

      {/* лента под аркой */}
      <path d="M84 166 H148 L138 178 L116 170 L94 178 Z" fill={C.accent} />

      {/* солнце и ветвь справа */}
      <circle cx="262" cy="62" r="30" fill="#fdeee0" stroke={C.peach200} strokeWidth={2} />
      <circle
        cx="262"
        cy="62"
        r="42"
        fill="none"
        stroke={C.skin}
        strokeWidth={2}
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      <path
        d="M210 166 C232 140 244 112 248 82"
        fill="none"
        stroke={C.dark}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Leaf x={228} y={142} rotate={-20} scale={0.75} />
      <Leaf x={238} y={118} rotate={-150} scale={0.75} />
      <Leaf x={246} y={96} rotate={-40} scale={0.65} />

      <Star x={26} y={36} r={8} fill={C.accent} />
      <Star x={300} y={128} r={6} fill={C.peach200} />
      <path d="M20 168 H300" stroke={C.line} strokeWidth={2} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Кабинет: декоративная полоса внизу (окна, цветы, ромбы)              */
/* ------------------------------------------------------------------ */
function ProfileArt() {
  const motifs = Array.from({ length: 12 }, (_, index) => {
    const x = 70 + index * 86;
    const kind = index % 3;
    if (kind === 0) {
      return (
        <g key={index} transform={`translate(${x} 0)`}>
          <path
            d="M-24 126 V96 A24 24 0 0 1 24 96 V126 Z"
            fill={C.cream}
            stroke={C.peach200}
            strokeWidth={2}
          />
          <circle cx="0" cy="88" r="8" fill={C.peach100} stroke={C.skin} strokeWidth={1.5} />
        </g>
      );
    }
    if (kind === 1) {
      return (
        <g key={index} transform={`translate(${x} 104)`}>
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <ellipse
              key={angle}
              cx="0"
              cy="-15"
              rx="6"
              ry="13"
              fill={C.peach200}
              transform={`rotate(${angle})`}
            />
          ))}
          <circle cx="0" cy="0" r="6" fill={C.accent} />
        </g>
      );
    }
    return (
      <g key={index} transform={`translate(${x} 0)`}>
        <path
          d="M0 78 L16 100 L0 122 L-16 100 Z"
          fill={C.peach100}
          stroke={C.skin}
          strokeWidth={2}
        />
        <path d="M0 92 L7 100 L0 108 L-7 100 Z" fill={C.accent} opacity={0.75} />
      </g>
    );
  });

  return (
    <svg viewBox="0 0 1168 150" className={styles.art} aria-hidden="true">
      <path d="M36 132 H1132" stroke={C.line} strokeWidth={2} />
      <path
        d="M70 142 H1098"
        stroke={C.line}
        strokeWidth={2}
        strokeDasharray="2 10"
        strokeLinecap="round"
      />
      {motifs}
      {/* центральная медальон-роза */}
      <g transform="translate(584 0)">
        <path
          d="M-40 132 V96 A40 40 0 0 1 40 96 V132 Z"
          fill={C.cream}
          stroke={C.line}
          strokeWidth={2}
        />
        <circle cx="0" cy="92" r="22" fill={C.peach100} stroke={C.skin} strokeWidth={2} />
        <path d="M0 76 C10 84 10 96 0 96 C-10 96 -10 84 0 76 Z" fill={C.accent} opacity={0.85} />
        <circle cx="0" cy="104" r="5" fill={C.accent} />
      </g>
      <Star x={36} y={60} r={8} fill={C.peach200} />
      <Star x={1132} y={60} r={8} fill={C.peach200} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Профиль организатора: гирлянда, медальон с лаврами                   */
/* ------------------------------------------------------------------ */
function OrganizerArt() {
  const leaves = Array.from({ length: 9 }, (_, index) => {
    const t = index / 8;
    const x = 160 + t * 420;
    const y = 30 + Math.sin(t * Math.PI) * 74;
    const tilt = (t - 0.5) * 70;
    return <Leaf key={index} x={x} y={y} rotate={tilt} scale={0.7} />;
  });
  return (
    <svg viewBox="0 0 1168 150" className={styles.art} aria-hidden="true">
      <path d="M40 132 H1128" stroke={C.line} strokeWidth={2} />
      {/* гирлянда слева и справа */}
      <path d="M80 46 Q420 150 584 70" fill="none" stroke={C.dark} strokeWidth={2} />
      <path d="M1088 46 Q748 150 584 70" fill="none" stroke={C.dark} strokeWidth={2} />
      {leaves}
      {leaves.map((leaf, index) => (
        <g key={`mirror-${index}`} transform="translate(1168 0) scale(-1 1)">
          {leaf}
        </g>
      ))}
      {/* кисти на концах */}
      {[80, 1088].map((x) => (
        <g key={x}>
          <circle cx={x} cy="46" r="5" fill={C.accent} />
          <path d={`M${x} 46 V78`} stroke={C.accent} strokeWidth={2} strokeLinecap="round" />
          <circle cx={x} cy="86" r="7" fill={C.peach200} />
        </g>
      ))}
      {/* медальон в центре */}
      <circle cx="584" cy="74" r="38" fill={C.cream} stroke={C.line} strokeWidth={2} />
      <circle cx="584" cy="74" r="28" fill={C.paper} stroke={C.peach200} strokeWidth={2} />
      <path
        d="M584 58 C592 66 592 76 584 84 C576 76 576 66 584 58 Z"
        fill={C.accent}
        opacity={0.9}
      />
      <path d="M574 88 C560 86 552 78 548 68 C560 70 570 78 574 88 Z" fill={C.peach200} />
      <path d="M594 88 C608 86 616 78 620 68 C608 70 598 78 594 88 Z" fill={C.peach200} />
      <Star x={320} y={110} r={6} fill={C.accent} />
      <Star x={848} y={110} r={6} fill={C.accent} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 404: оборванный пунктирный маршрут и компас                          */
/* ------------------------------------------------------------------ */
function NotFoundArt() {
  return (
    <svg viewBox="0 0 1168 150" className={styles.art} aria-hidden="true">
      <path d="M40 132 H1128" stroke={C.line} strokeWidth={2} />
      {/* маршрут, оборванный посередине */}
      <path
        d="M70 112 C160 44 250 138 350 92 C420 60 460 30 520 64"
        fill="none"
        stroke={C.accent}
        strokeWidth={2.5}
        strokeDasharray="9 9"
        strokeLinecap="round"
      />
      <path
        d="M650 68 C712 34 754 66 824 92 C922 130 1010 50 1098 104"
        fill="none"
        stroke={C.accent}
        strokeWidth={2.5}
        strokeDasharray="9 9"
        strokeLinecap="round"
      />
      <path
        d="M540 74 C556 84 566 92 578 98"
        fill="none"
        stroke={C.peach200}
        strokeWidth={2.5}
        strokeDasharray="2 8"
        strokeLinecap="round"
      />
      <path
        d="M634 98 C616 92 606 84 594 76"
        fill="none"
        stroke={C.peach200}
        strokeWidth={2.5}
        strokeDasharray="2 8"
        strokeLinecap="round"
      />

      {/* компас */}
      <g transform="translate(584 70)">
        <circle cx="0" cy="0" r="30" fill={C.cream} stroke={C.peach200} strokeWidth={2} />
        <circle cx="0" cy="0" r="22" fill={C.paper} stroke={C.line} strokeWidth={1.5} />
        <path d="M0 -22 L7 0 L0 22 L-7 0 Z" fill={C.accent} />
        <path d="M-22 0 L0 -7 L22 0 L0 7 Z" fill={C.peach200} />
        <circle cx="0" cy="0" r="4" fill={C.cream} stroke={C.dark} strokeWidth={1.5} />
      </g>

      <Star x={250} y={44} r={8} fill={C.peach200} />
      <Star x={930} y={58} r={8} fill={C.peach200} />
      <Star x={110} y={64} r={6} fill={C.accent} />
      <Star x={1060} y={58} r={6} fill={C.accent} />
      <circle cx="430" cy="118" r="4" fill={C.skin} />
      <circle cx="742" cy="120" r="4" fill={C.skin} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Пустой кабинет гостя: большая арка с фонарём, ключом и веткой        */
/* ------------------------------------------------------------------ */
function ProfileGuestArt() {
  return (
    <svg viewBox="0 0 460 460" className={styles.art} aria-hidden="true">
      {/* арка-окно */}
      <path
        d="M96 436 V216 A116 116 0 0 1 328 216 V436 Z"
        fill={C.peach50}
        stroke={C.line}
        strokeWidth={2}
      />
      <path d="M120 426 V222 A92 92 0 0 1 304 222 V426" {...soft} strokeDasharray="2 8" />
      <path
        d="M146 436 V232 A66 66 0 0 1 278 232 V436"
        fill={C.cream}
        stroke={C.peach200}
        strokeWidth={2}
      />

      {/* солнце справа сверху */}
      <circle cx="392" cy="96" r="40" fill="#fdeee0" stroke={C.peach200} strokeWidth={2} />
      <circle
        cx="392"
        cy="96"
        r="54"
        fill="none"
        stroke={C.skin}
        strokeWidth={2}
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      <circle cx="392" cy="96" r="14" fill={C.peach200} />

      {/* фонарь на нити внутри арки */}
      <g>
        <path d="M212 74 V116" fill="none" stroke={C.dark} strokeWidth={1.8} />
        <rect x="201" y="110" width="22" height="8" rx="3" fill={C.dark} />
        <path
          d="M190 118 H234 L244 136 L234 182 H190 L180 136 Z"
          fill={C.accent}
          stroke={C.dark}
          strokeWidth={1.8}
        />
        <ellipse cx="212" cy="150" rx="8" ry="15" fill={C.cream} opacity={0.85} />
      </g>

      {/* ключ */}
      <g transform="translate(186 288) rotate(36)">
        <rect
          x="36"
          y="-9"
          width="104"
          height="18"
          rx="6"
          fill={C.skin}
          stroke={C.dark}
          strokeWidth={2}
        />
        <rect
          x="108"
          y="9"
          width="13"
          height="22"
          rx="3"
          fill={C.peach200}
          stroke={C.dark}
          strokeWidth={2}
        />
        <rect
          x="82"
          y="9"
          width="13"
          height="30"
          rx="3"
          fill={C.peach200}
          stroke={C.dark}
          strokeWidth={2}
        />
      </g>
      <circle cx="186" cy="288" r="40" fill={C.peach100} stroke={C.accent} strokeWidth={2.5} />
      <circle cx="186" cy="288" r="26" fill={C.cream} stroke={C.peach200} strokeWidth={2} />
      <circle cx="186" cy="288" r="11" fill={C.peach200} />

      {/* ветвь у основания арки */}
      <path
        d="M104 438 C138 400 176 390 214 408"
        fill="none"
        stroke={C.dark}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Leaf x={118} y={420} rotate={-150} scale={0.85} />
      <Leaf x={148} y={404} rotate={-40} scale={0.95} />
      <Leaf x={178} y={398} rotate={-30} scale={0.85} />
      <Leaf x={204} y={406} rotate={-70} scale={0.7} />

      {/* искры и линия пола */}
      <Star x={78} y={104} r={11} fill={C.accent} />
      <Star x={352} y={226} r={8} fill={C.peach200} />
      <Star x={64} y={286} r={7} fill={C.peach200} />
      <circle cx="330" cy="352" r="5" fill={C.skin} />
      <circle cx="76" cy="382" r="4" fill={C.peach200} />
      <path d="M62 440 H412" stroke={C.line} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

const ART: Record<ArtKind, () => ReactElement> = {
  home: HomeArt,
  create: CreateArt,
  settings: SettingsArt,
  notifications: NotificationsArt,
  organizers: OrganizersArt,
  profile: ProfileArt,
  profileGuest: ProfileGuestArt,
  organizer: OrganizerArt,
  notfound: NotFoundArt
};

export function PageArt({ kind, className }: { kind: ArtKind; className?: string }) {
  const Art = ART[kind];
  return (
    <div className={className ? `${className}` : undefined} aria-hidden="true">
      <Art />
    </div>
  );
}
