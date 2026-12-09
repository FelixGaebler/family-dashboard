// Seasonal decoration on the shelf next to the sparrow. Pure function of the date (Europe/Berlin).
export type Season =
  | { kind: "advent"; candles: number } // 1st Advent Sunday .. Dec 23
  | { kind: "xmas"; brown: number } // Dec 24-30: tree, 0 = fresh green .. 1 = fully brown
  | { kind: "silvester" } // Dec 31: brown tree, disco ball, fireworks
  | { kind: "newyear" } // Jan 1: fireworks
  | { kind: "easter" } // Good Friday .. Easter Monday: nest with eggs
  | null;

const ymd = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }); // YYYY-MM-DD
const dayNo = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 86_400_000;

// Anonymous Gregorian algorithm (Meeus/Jones/Butcher).
export function easterSunday(y: number): [number, number] {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return [month, ((h + l - 7 * m + 114) % 31) + 1];
}

export function season(now: Date): Season {
  const [y, m, d] = ymd.format(now).split("-").map(Number);
  const today = dayNo(y, m, d);

  const xmasDow = new Date(Date.UTC(y, 11, 25)).getUTCDay();
  const fourthAdvent = dayNo(y, 12, 25) - (xmasDow === 0 ? 7 : xmasDow);
  const firstAdvent = fourthAdvent - 21;
  if (today >= firstAdvent && today <= dayNo(y, 12, 23)) return { kind: "advent", candles: Math.min(4, 1 + Math.floor((today - firstAdvent) / 7)) };
  if (m === 12 && d >= 24 && d <= 30) return { kind: "xmas", brown: d <= 26 ? 0 : (d - 26) / 4 };
  if (m === 12 && d === 31) return { kind: "silvester" };
  if (m === 1 && d === 1) return { kind: "newyear" };

  const [em, ed] = easterSunday(y);
  const easter = dayNo(y, em, ed);
  if (today >= easter - 2 && today <= easter + 1) return { kind: "easter" };
  return null;
}

/** "2026-12-24" -> noon that day in Berlin (noon: safe from DST/UTC day shifts). */
export const parseDay = (v: string | null | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00+01:00`) : null);

/** For previews: `?date=2026-12-24` on the display page. */
export const previewDate = (search: string) => parseDay(new URLSearchParams(search).get("date"));

const iso = (dayNumber: number) => new Date(dayNumber * 86_400_000).toISOString().slice(0, 10);

/** Dates for the /test/ page: Advent Sundays and Easter of a given year as YYYY-MM-DD. */
export function adventSunday(y: number, n: 1 | 2 | 3 | 4) {
  const xmasDow = new Date(Date.UTC(y, 11, 25)).getUTCDay();
  return iso(dayNo(y, 12, 25) - (xmasDow === 0 ? 7 : xmasDow) - 7 * (4 - n));
}
export function easterDay(y: number, offset = 0) {
  const [m, d] = easterSunday(y);
  return iso(dayNo(y, m, d) + offset);
}
