"use client";

import { useEffect, useRef, useState } from "react";
import { post } from "@/lib/api";

// Target of the QR code on the display: redeems the one-time code, the server sets the session cookie.
export default function Pair() {
  const [state, setState] = useState<"busy" | "ok" | "failed">("busy");
  const started = useRef(false); // the code is single-use: never send it twice (React dev mode runs effects twice)
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = new URLSearchParams(location.search).get("code") ?? "";
    post("/api/pair", { code }).then((res) => {
      if (!res?.ok) return setState("failed");
      setState("ok"); // a short "connected" moment before the shopping list
      setTimeout(() => location.replace("/admin/"), 1800);
    });
  }, []);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6 text-lg">
      {state === "ok" ? (
        <>
          <h1 className="font-heading text-2xl">Verbunden ✓</h1>
          <p className="text-muted-foreground">Ab jetzt kannst du Einkauf, To-dos und die Anzeige am Display von diesem Handy aus steuern.</p>
        </>
      ) : state === "failed" ? (
        <>
          <h1 className="text-2xl font-semibold">Verbinden hat nicht geklappt</h1>
          <p className="text-muted-foreground">Der Code ist abgelaufen oder wurde schon benutzt. Bitte am Display auf „Handy verbinden“ tippen und den neuen QR-Code scannen.</p>
        </>
      ) : (
        <p>Verbinde mit DayDock …</p>
      )}
    </main>
  );
}
