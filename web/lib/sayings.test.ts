import { describe, expect, it } from "vitest";
import { isNight, sayings, type SayInput } from "./sayings";
import type { Weather } from "./weather";

const empty = { shopping: [], todos: [] };
const at = (iso: string) => new Date(iso); // times below are Europe/Berlin winter (UTC+1)
const weather = (code: number, t: number) => ({ current: { temperature_2m: t, weather_code: code } }) as Weather;
const base = (over: Partial<SayInput>): SayInput => ({ now: at("2026-12-09T08:00:00+01:00"), weather: null, events: null, lists: empty, ...over });

describe("sayings", () => {
  it("puts an appointment within 3 h first", () => {
    const s = sayings(base({ events: [{ title: "Zahnarzt", start: "2026-12-09T10:30:00+01:00", end: "", allDay: false }] }));
    expect(s[0]).toBe("Gleich um 10:30: Zahnarzt.");
  });
  it("greets by time of day in Berlin time", () => {
    expect(sayings(base({}))).toContain("Moin! Gut geschlafen?");
    expect(sayings(base({ now: at("2026-12-09T12:30:00+01:00") }))).toContain("Mahlzeit!");
    expect(sayings(base({ now: at("2026-06-10T08:00:00+02:00") }))[0]).toBe("Moin! Gut geschlafen?"); // no holiday: greeting first
  });
  it("comments on rain and frost", () => {
    expect(sayings(base({ weather: weather(61, 5) }))).toContain("Draußen regnet es. Schirm nicht vergessen.");
    expect(sayings(base({ weather: weather(3, -2) }))).toContain("Frostig heute, -2°. Warm anziehen!");
  });
  it("counts open list items and praises when done", () => {
    const lists = { shopping: [{ id: "1", text: "Milch", done: false }, { id: "2", text: "Brot", done: false }], todos: [{ id: "3", text: "x", done: true }] };
    const s = sayings(base({ lists }));
    expect(s).toContain("2 Sachen stehen auf dem Einkaufszettel.");
    expect(s).toContain("Alle To-dos erledigt. Prima!");
  });
  it("mentions tomorrow", () => {
    const s = sayings(base({ events: [{ title: "Markt", start: "2026-12-10", end: "", allDay: true }] }));
    expect(s).toContain("Morgen steht an: Markt.");
  });
});

describe("holiday lines", () => {
  const first = (iso: string) => sayings(base({ now: at(`${iso}T09:00:00+01:00`) }))[0];
  it("greets the season before the time of day", () => {
    expect(first("2026-12-06")).toBe("Schönen 2. Advent!");
    expect(first("2026-12-09")).toBe("Schon 2 Kerzen brennen am Adventskranz.");
    expect(first("2026-12-24")).toBe("Heute ist Heiligabend. Frohe Weihnachten!");
    expect(first("2026-12-28")).toBe("Der Baum nadelt schon ganz schön.");
    expect(first("2026-12-31")).toBe("Guten Rutsch ins neue Jahr!");
    expect(first("2027-03-28")).toBe("Frohe Ostern! Hast du alle Eier gefunden?");
  });
});

describe("isNight", () => {
  it("is night 22-6 Berlin time", () => {
    expect(isNight(at("2026-12-09T23:00:00+01:00"))).toBe(true);
    expect(isNight(at("2026-12-09T05:59:00+01:00"))).toBe(true);
    expect(isNight(at("2026-12-09T06:00:00+01:00"))).toBe(false);
  });
});
