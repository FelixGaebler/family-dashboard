"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { post, type Item, type ListName } from "@/lib/api";

// Display variant: ticking off is the only interaction on the device; adding/removing happens on the phone (/admin/).
// No local refetch needed: the backend pushes a "lists" SSE event after every change.
export function ListCard({ list, title, items }: { list: ListName; title: string; items: Item[] }) {
  return (
    <Card className="min-h-0 flex-1">
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-col">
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
