"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { post, type Item, type ListName } from "@/lib/api";

// One list as a full phone page: add on top, tick or delete below.
export function AdminList({ list, title, items }: { list: ListName; title: string; items: Item[] }) {
  const form = useRef<HTMLFormElement>(null);
  const open = items.filter((i) => !i.done).length;
  return (
    <>
      <div className="flex items-baseline justify-between">
        <h1 className="font-heading text-3xl">{title}</h1>
        <span className="text-muted-foreground">{open === 0 ? "alles erledigt" : `${open} offen`}</span>
      </div>
      <form
        ref={form}
        action={async (fd) => {
          await post(`/api/lists/${list}`, { text: fd.get("text") });
          form.current?.reset();
        }}
        className="flex gap-2"
      >
        <Input name="text" placeholder="Hinzufügen …" autoComplete="off" maxLength={200} className="h-14 text-lg" aria-label={`${title}: neuer Eintrag`} />
        <Button type="submit" className="h-14 px-6 text-2xl" aria-label="Hinzufügen">+</Button>
      </form>
      <ul className="flex flex-col divide-y divide-border">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-2">
            <Label className="flex flex-1 cursor-pointer items-center gap-4 py-3 text-lg font-normal">
              <Checkbox className="size-7" checked={item.done} onCheckedChange={() => post(`/api/lists/${list}/${item.id}/toggle`)} />
              <span className={item.done ? "text-muted-foreground line-through" : ""}>{item.text}</span>
            </Label>
            <Button variant="ghost" className="size-12 text-2xl text-muted-foreground" aria-label={`${item.text} löschen`} onClick={() => post(`/api/lists/${list}/${item.id}/delete`)}>
              ×
            </Button>
          </li>
        ))}
        {items.length === 0 && <li className="py-3 text-muted-foreground">Noch nichts eingetragen.</li>}
      </ul>
      {items.some((i) => i.done) && (
        <Button variant="outline" className="h-12 self-start text-base" onClick={() => post(`/api/lists/${list}/clear-done`)}>
          Erledigte entfernen
        </Button>
      )}
    </>
  );
}
