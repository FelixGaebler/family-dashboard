// Client for the Go backend (server/). Types mirror its JSON.
export type CalendarEvent = { title: string; start: string; end: string; allDay: boolean };
export type ListName = "shopping" | "todos";
export type Item = { id: string; text: string; done: boolean };
export type Lists = Record<ListName, Item[]>;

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
