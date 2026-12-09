"use client";

import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { get } from "@/lib/api";

type Pairing = { url: string; expires: string; paired: number };
const SHOW_MS = 60_000; // after a tap: until a phone pairs, at most 1 min (UX review: 5 s was too short to open the camera)

// Draws the QR modules in the current text colour on a transparent background (follows light/dark).
// One path, one fill: cheap for software rendering.
function QrCode({ rows, className }: { rows: string[]; className?: string }) {
  const n = rows.length;
  let d = "";
  rows.forEach((row, y) => [...row].forEach((c, x) => c === "1" && (d += `M${x + 2} ${y + 2}h1v1h-1z`)));
  return (
    <svg viewBox={`0 0 ${n + 4} ${n + 4}`} className={className} role="img" aria-label="QR-Code zum Verbinden" shapeRendering="crispEdges">
      <path d={d} fill="currentColor" />
    </svg>
  );
}

// Without a paired phone the QR is always visible; afterwards a tap on the quiet button reveals it until pairing (max 1 min); tapping it hides it.
// `pairedTick` increments when a phone pairs (SSE "paired"): hide the QR and refresh.
export function PairingCard({ pairedTick }: { pairedTick: number }) {
  const [info, setInfo] = useState<Pairing | null>(null);
  const [rows, setRows] = useState<string[] | null>(null);
  // The overlay remembers the pairing tick it was opened at, so a new pairing closes it without a state reset in an effect.
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const open = openedAt === pairedTick;

  useEffect(() => {
    const load = () => {
      get<Pairing>("/api/pairing").then((p) => p && setInfo(p));
      get<{ rows: string[] }>("/api/pairing/qr").then((q) => q && setRows(q.rows));
    };
    load();
    const t = setInterval(load, 60_000); // the code rotates every 10 min
    return () => clearInterval(t);
  }, [pairedTick]);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpenedAt(null), SHOW_MS);
    return () => clearTimeout(t);
  }, [open]);

  if (!info || !rows) return null;
  if (info.paired > 0 && !open)
    return (
      <Button variant="ghost" className="h-12 gap-2 px-3 text-base text-muted-foreground" onClick={() => setOpenedAt(pairedTick)}>
        <Smartphone className="size-5" aria-hidden />
        Handy verbinden
      </Button>
    );
  return (
    <div className="flex items-center gap-5" onClick={() => setOpenedAt(null)}>
      <div className="max-w-[16rem] text-right text-lg">
        <div className="font-heading text-2xl">Mit dem Handy scannen</div>
        <div className="text-muted-foreground">um Einkauf, Termine und Anzeige einzustellen.</div>
      </div>
      <QrCode rows={rows} className="size-44" />
    </div>
  );
}
