// What the sparrow on the display says. Pure function of the dashboard data, no network, no AI.
import type { CalendarEvent, Lists } from "./api";
import { season } from "./season";
import type { Weather } from "./weather";

const hm = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const hourFmt = new Intl.DateTimeFormat("de-DE", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Berlin" });
// formatToParts: de-DE formats a bare hour as "8 Uhr", which Number() turns into NaN
const hourOf = (d: Date) => Number(hourFmt.formatToParts(d).find((p) => p.type === "hour")?.value);
const dayKey = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(d); // YYYY-MM-DD

export type SayInput = { now: Date; weather: Weather | null; events: CalendarEvent[] | null; lists: Lists };

export const isNight = (now: Date) => {
  const h = hourOf(now);
  return h >= 22 || h < 6;
};

function greeting(h: number) {
  if (h < 10) return "Moin! Gut geschlafen?";
  if (h < 12) return "Schönen Vormittag!";
  if (h < 14) return "Mahlzeit!";
  if (h < 18) return "Schönen Nachmittag.";
  return "Guten Abend. Zeit, die Füße hochzulegen.";
}

function weatherLine(w: Weather): string | null {
  const t = Math.round(w.current.temperature_2m);
  const c = w.current.weather_code;
  if (c >= 71 && c <= 77) return "Es schneit! Draußen ist es glatt, also vorsichtig.";
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return "Draußen regnet es. Schirm nicht vergessen.";
  if (c >= 95) return "Es gewittert. Heute lieber drinnen bleiben.";
  if (t <= 0) return `Frostig heute, ${t}°. Warm anziehen!`;
  if (t >= 26) return `${t}° heute. Viel trinken!`;
  if (c <= 1) return `Die Sonne scheint bei ${t}°. Wie wär's mit einem kleinen Spaziergang?`;
  return null;
}

function holidayLine(now: Date): string | null {
  const s = season(now);
  const md = dayKey(now).slice(5);
  const sunday = new Intl.DateTimeFormat("de-DE", { weekday: "long", timeZone: "Europe/Berlin" }).format(now) === "Sonntag";
  switch (s?.kind) {
    case "advent":
      if (sunday) return `Schönen ${s.candles}. Advent!`;
      return s.candles === 1 ? "Die erste Kerze am Adventskranz brennt schon." : `Schon ${s.candles} Kerzen brennen am Adventskranz.`;
    case "xmas":
      if (md === "12-24") return "Heute ist Heiligabend. Frohe Weihnachten!";
      if (s.brown === 0) return "Frohe Weihnachten!";
      return s.brown < 1 ? "Der Baum nadelt schon ganz schön." : "Der Baum ist hinüber. Zeit, ihn rauszubringen?";
    case "silvester":
      return "Guten Rutsch ins neue Jahr!";
    case "newyear":
      return "Frohes neues Jahr!";
    case "easter":
      return "Frohe Ostern! Hast du alle Eier gefunden?";
  }
  return null;
}

/** Candidates in priority order: an imminent appointment always comes first. */
export function sayings({ now, weather, events, lists }: SayInput): string[] {
  const out: string[] = [];
  const today = dayKey(now);
  const tomorrow = dayKey(new Date(now.getTime() + 86_400_000));
  const upcoming = (events ?? []).filter((e) => !e.allDay && new Date(e.start) > now);
  const soon = upcoming.find((e) => new Date(e.start).getTime() - now.getTime() <= 3 * 3_600_000);
  if (soon) out.push(`Gleich um ${hm.format(new Date(soon.start))}: ${soon.title}.`);

  const h = holidayLine(now);
  if (h) out.push(h);
  out.push(greeting(hourOf(now)));
  const w = weather && weatherLine(weather);
  if (w) out.push(w);

  const later = upcoming.find((e) => e !== soon && dayKey(new Date(e.start)) === today);
  if (later) out.push(`Heute um ${hm.format(new Date(later.start))}: ${later.title}.`);
  const tmr = (events ?? []).find((e) => dayKey(new Date(e.start)) === tomorrow);
  if (tmr) out.push(`Morgen steht an: ${tmr.title}.`);

  const shopping = lists.shopping.filter((i) => !i.done).length;
  if (shopping === 1) out.push("Eine Sache steht auf dem Einkaufszettel.");
  if (shopping > 1) out.push(`${shopping} Sachen stehen auf dem Einkaufszettel.`);
  const todos = lists.todos.filter((i) => !i.done).length;
  if (todos > 0) out.push(todos === 1 ? "Noch ein To-do offen." : `Noch ${todos} To-dos offen.`);
  else if (lists.todos.length > 0) out.push("Alle To-dos erledigt. Prima!");

  const weekday = new Intl.DateTimeFormat("de-DE", { weekday: "long", timeZone: "Europe/Berlin" }).format(now);
  if (weekday === "Freitag") out.push("Freitag! Bald ist Wochenende.");
  if (weekday === "Sonntag") out.push("Schönen Sonntag!");
  return out;
}
