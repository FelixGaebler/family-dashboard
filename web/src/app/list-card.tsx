"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { post, type Item, type ListName } from "@/lib/api";

// No local refetch needed: the backend pushes a "lists" SSE event after every change.
export function ListCard({ list, title, items }: { list: ListName; title: string; items: Item[] }) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <Card className="min-h-0 flex-1">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-xl">{title}</CardTitle>
        {items.some((i) => i.done) && (
          <Button variant="ghost" size="lg" className="h-12" onClick={() => post(`/api/lists/${list}/clear-done`)}>
            Erledigte entfernen
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex min-h-0 flex-col gap-3">
        <form
          ref={form}
          action={async (fd) => {
            await post(`/api/lists/${list}`, { text: fd.get("text") });
            form.current?.reset();
          }}
          className="flex gap-2"
        >
          <Input name="text" placeholder="Hinzufügen …" autoComplete="off" className="h-12 text-lg md:text-lg" aria-label={`${title}: neuer Eintrag`} />
          <Button type="submit" size="icon-lg" className="size-12 text-2xl" aria-label="Hinzufügen">+</Button>
        </form>
        <ul className="flex flex-col gap-1 overflow-y-auto">
          {items.map((item) => (
            <li key={item.id}>
              {/* Whole row is the touch target. */}
              <Label className="flex cursor-pointer items-center gap-3 rounded-md py-3 text-lg font-normal">
                <Checkbox className="size-7" checked={item.done} onCheckedChange={() => post(`/api/lists/${list}/${item.id}/toggle`)} />
                <span className={item.done ? "text-muted-foreground line-through" : ""}>{item.text}</span>
              </Label>
            </li>
          ))}
          {items.length === 0 && <li className="text-muted-foreground">Leer</li>}
        </ul>
      </CardContent>
    </Card>
  );
}
