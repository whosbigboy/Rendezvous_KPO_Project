/** Русские формы числительных: 1 мероприятие, 2 мероприятия, 5 мероприятий. */
export function plural(count: number, forms: [string, string, string]): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return forms[0];
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return forms[1];
  }
  return forms[2];
}

export const eventsWord = (count: number): string =>
  plural(count, ["мероприятие", "мероприятия", "мероприятий"]);

export const followersWord = (count: number): string =>
  plural(count, ["подписчик", "подписчика", "подписчиков"]);

export const seatsWord = (count: number): string => plural(count, ["место", "места", "мест"]);
export const meetingsWord = (count: number): string =>
  plural(count, ["встреча", "встречи", "встреч"]);
