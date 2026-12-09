"use client";

import { useEffect, useRef, useState } from "react";
import { post } from "@/lib/api";

// Target of the QR code on the display: redeems the one-time code, the server sets the session cookie.
export default function Pair() {
  const [failed, setFailed] = useState(false);
  const started = useRef(false); // the code is single-use: never send it twice (React dev mode runs effects twice)
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = new URLSearchParams(location.search).get("code") ?? "";
    post("/api/pair", { code }).then((res) => (res?.ok ? location.replace("/admin/") : setFailed(true)));
  }, []);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6 text-lg">
      {failed ? (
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
