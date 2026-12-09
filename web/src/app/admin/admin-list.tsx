"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { get, post, type Item, type ListName, type Lists } from "@/lib/api";

const OFFLINE = "Nicht gespeichert – ist das Handy im WLAN zu Hause?";

// One list as a full phone page: add on top, tick, edit (tap the text) or delete below; deleting can be undone for a few seconds.
export function AdminList({ list, title, items }: { list: ListName; title: string; items: Item[] }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [undo, setUndo] = useState<{ label: string; items: Item[] } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const open = items.filter((i) => !i.done).length;

  useEffect(() => () => clearTimeout(timer.current), []);

  // Every write checks the answer: on failure the user's input stays and they get told why.
  async function send(path: string, body: unknown = {}) {
    const res = await post(path, body);
    if (!res?.ok) setError(OFFLINE);
    else setError("");
    return !!res?.ok;
  }

  async function add() {
    const t = text.trim();
    if (!t) return;
    if (await send(`/api/lists/${list}`, { text: t })) setText("");
  }

  async function remove(gone: Item[], path: string, label: string) {
    if (!(await send(path))) return;
    setUndo({ label, items: gone });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setUndo(null), 6000);
  }

  // Undo = add again (new id, at the end), ticked ones ticked again.
  async function restore() {
    const back = undo;
    setUndo(null);
    for (const it of back?.items ?? []) {
      const res = await post(`/api/lists/${list}`, { text: it.text });
      if (!res?.ok) return setError(OFFLINE);
      if (it.done) {
        const again = (await get<Lists>("/api/lists"))?.[list].filter((x) => x.text === it.text && !x.done).pop();
        if (again) await post(`/api/lists/${list}/${again.id}/toggle`);
      }
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const t = editing.text.trim();
    const before = items.find((i) => i.id === editing.id)?.text;
    if (t && t !== before && !(await send(`/api/lists/${list}/${editing.id}/text`, { text: t }))) return;
    setEditing(null);
  }

  return (
    <>
      <div className="flex items-baseline justify-between">
        <h1 className="font-heading text-3xl">{title}</h1>
        <span className="text-muted-foreground">{open === 0 ? "alles erledigt" : `${open} offen`}</span>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="flex gap-2"
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Hinzufügen …" autoComplete="off" maxLength={200} className="h-14 text-lg" aria-label={`${title}: neuer Eintrag`} />
        <Button type="submit" className="h-14 px-6 text-2xl" aria-label="Hinzufügen" disabled={!text.trim()}>+</Button>
      </form>
      {error && <p role="alert" className="text-destructive">{error}</p>}

      <ul className="flex flex-col divide-y divide-border">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-1">
            <Checkbox className="size-7 border-2 border-muted-foreground bg-transparent" checked={item.done} aria-label={`${item.text} abhaken`} onCheckedChange={() => send(`/api/lists/${list}/${item.id}/toggle`)} />
            {editing?.id === item.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveEdit();
                }}
              >
                <Input autoFocus value={editing.text} maxLength={200} className="h-12 text-lg" onChange={(e) => setEditing({ ...editing, text: e.target.value })} onBlur={saveEdit} aria-label="Eintrag bearbeiten" />
              </form>
            ) : (
              <Button
                variant="ghost"
                className={`h-auto flex-1 justify-start whitespace-normal px-1 py-3 text-left text-lg font-normal ${item.done ? "text-muted-foreground line-through" : ""}`}
                onClick={() => setEditing({ id: item.id, text: item.text })}
                aria-label={`${item.text} bearbeiten`}
              >
                {item.text}
              </Button>
            )}
            <Button variant="ghost" className="size-12 text-2xl text-muted-foreground" aria-label={`${item.text} löschen`} onClick={() => remove([item], `/api/lists/${list}/${item.id}/delete`, `„${item.text}“ gelöscht`)}>
              ×
            </Button>
          </li>
        ))}
        {items.length === 0 && <li className="py-3 text-muted-foreground">Noch nichts eingetragen.</li>}
      </ul>
      {items.some((i) => i.done) && (
        <Button
          variant="outline"
          className="h-12 self-start text-base"
          onClick={() => {
            const done = items.filter((i) => i.done);
            remove(done, `/api/lists/${list}/clear-done`, done.length === 1 ? "1 erledigter Eintrag entfernt" : `${done.length} erledigte Einträge entfernt`);
          }}
        >
          Erledigte entfernen
        </Button>
      )}

      {undo && (
        <div role="status" className="fixed inset-x-4 bottom-4 z-20 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-xl bg-foreground px-5 py-3 text-background">
          <span>{undo.label}</span>
          <Button variant="secondary" className="h-11" onClick={restore}>Rückgängig</Button>
        </div>
      )}
    </>
  );
}
