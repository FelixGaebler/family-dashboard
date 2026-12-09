"use client";

import { useEffect, useState } from "react";
import { get, type Lists } from "@/lib/api";

// Lists with live updates: the server pushes "lists" over SSE after every change (from any phone or the display).
export function useLists() {
  const [lists, setLists] = useState<Lists>({ shopping: [], todos: [] });
  useEffect(() => {
    const load = () => get<Lists>("/api/lists").then((l) => l && setLists(l));
    const stream = new EventSource("/api/stream");
    stream.onopen = load;
    stream.onmessage = (e) => e.data === "lists" && load();
    return () => stream.close();
  }, []);
  return lists;
}
