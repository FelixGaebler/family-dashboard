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

export async function post(path: string, body: unknown = {}) {
  await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
