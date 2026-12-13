const TYPES: Record<string, string> = {
  lecture: "Лекция",
  music: "Музыка",
  walk: "Прогулка",
  workshop: "Мастер-класс",
  other: "Встреча"
};

export function typeLabel(value: string): string {
  return TYPES[value] ?? value;
}
