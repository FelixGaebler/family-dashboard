// Client for the Go backend (server/). Types mirror its JSON.
export type CalendarEvent = { title: string; start: string; end: string; allDay: boolean };
export type ListName = "shopping" | "todos";
export type Item = { id: string; text: string; done: boolean };
export type Lists = Record<ListName, Item[]>;

/** Like get(), plus the server-side data age in seconds (X-Data-Age; stale cache when the internet is down). */
export async function getWithAge<T>(path: string): Promise<{ data: T; age: number } | null> {
  try {
    const res = await fetch(path);
    return res.ok ? { data: await res.json(), age: Number(res.headers.get("X-Data-Age") ?? 0) } : null;
  } catch {
    return null;
  }
}

export async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(path);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export type Theme = { mode: "light" | "dark" | "schedule"; darkFrom: string; darkTo: string };
export type Settings = { calendarUrls: string[]; theme: Theme };

async function send(method: string, path: string, body: unknown) {
  try {
    const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return res;
  } catch {
    return null;
  }
}

export const post = (path: string, body: unknown = {}) => send("POST", path, body);
export const put = (path: string, body: unknown) => send("PUT", path, body);
