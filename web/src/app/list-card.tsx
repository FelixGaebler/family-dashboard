"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { post, type Item, type ListName } from "@/lib/api";

// Display variant: ticking off is the only interaction on the device; adding/removing happens on the phone (/admin/).
// No local refetch needed: the backend pushes a "lists" SSE event after every change.
export function ListCard({ list, title, items }: { list: ListName; title: string; items: Item[] }) {
  return (
    <section className="flex min-h-0 flex-col">
      <h2 className="mb-3 font-heading text-3xl font-medium">{title}</h2>
      <ul className="flex flex-col overflow-y-auto">
        {items.map((item) => (
          <li key={item.id}>
            {/* Whole row is the touch target. */}
            <Label className="flex cursor-pointer items-center gap-5 py-3 text-2xl font-normal">
              <Checkbox className="size-10 rounded-md border-2 border-muted-foreground bg-transparent" checked={item.done} onCheckedChange={() => post(`/api/lists/${list}/${item.id}/toggle`)} />
              <span className={item.done ? "text-muted-foreground line-through" : ""}>{item.text}</span>
            </Label>
          </li>
        ))}
        {items.length === 0 && <li className="text-2xl text-muted-foreground">Nichts offen.</li>}
      </ul>
    </section>
  );
}
