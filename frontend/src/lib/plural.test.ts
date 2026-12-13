import { describe, expect, it } from "vitest";

import { eventsWord, followersWord, plural, seatsWord } from "./plural";

describe("plural", () => {
  it("выбирает форму для 1, 2 и 5", () => {
    expect(eventsWord(1)).toBe("мероприятие");
    expect(eventsWord(2)).toBe("мероприятия");
    expect(eventsWord(5)).toBe("мероприятий");
  });

  it("не путается на 11–14", () => {
    expect(seatsWord(11)).toBe("мест");
    expect(seatsWord(14)).toBe("мест");
    expect(seatsWord(21)).toBe("место");
    expect(followersWord(22)).toBe("подписчика");
  });

  it("возвращает третью форму для нуля", () => {
    expect(plural(0, ["штука", "штуки", "штук"])).toBe("штук");
  });
});
