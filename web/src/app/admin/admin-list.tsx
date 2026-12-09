"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { post, type Item, type ListName } from "@/lib/api";

// Phone variant: add, tick, delete. The server pushes "lists" over SSE, the page refetches.
export function AdminList({ list, title, items }: { list: ListName; title: string; items: Item[] }) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-xl">{title}</CardTitle>
        {items.some((i) => i.done) && (
          <Button variant="ghost" onClick={() => post(`/api/lists/${list}/clear-done`)}>
            Erledigte entfernen
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <form
          ref={form}
          action={async (fd) => {
            await post(`/api/lists/${list}`, { text: fd.get("text") });
            form.current?.reset();
          }}
          className="flex gap-2"
        >
          <Input name="text" placeholder="Hinzufügen …" autoComplete="off" maxLength={200} className="h-12 text-lg" aria-label={`${title}: neuer Eintrag`} />
          <Button type="submit" className="h-12 px-5 text-lg" aria-label="Hinzufügen">+</Button>
        </form>
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2">
              <Label className="flex flex-1 cursor-pointer items-center gap-3 py-2 text-lg font-normal">
                <Checkbox className="size-6" checked={item.done} onCheckedChange={() => post(`/api/lists/${list}/${item.id}/toggle`)} />
                <span className={item.done ? "text-muted-foreground line-through" : ""}>{item.text}</span>
              </Label>
              <Button variant="ghost" className="h-11 w-11 text-xl" aria-label={`${item.text} löschen`} onClick={() => post(`/api/lists/${list}/${item.id}/delete`)}>
                ×
              </Button>
            </li>
          ))}
          {items.length === 0 && <li className="text-muted-foreground">Leer</li>}
        </ul>
      </CardContent>
    </Card>
  );
}
