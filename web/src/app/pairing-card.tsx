"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { get } from "@/lib/api";

type Pairing = { url: string; expires: string; paired: number };

// Shows the pairing QR on the display. Without any paired phone it is always visible; afterwards a tap reveals it for 2 min.
// `pairedTick` increments when a phone pairs (SSE "paired"): hide the QR and refresh the count.
export function PairingCard({ pairedTick }: { pairedTick: number }) {
  const [info, setInfo] = useState<Pairing | null>(null);
  // Overlay remembers the pairing tick it was opened at, so a new pairing closes it without a state reset in an effect.
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const open = openedAt === pairedTick;

  useEffect(() => {
    const load = () => get<Pairing>("/api/pairing").then((p) => p && setInfo(p));
    load();
    const t = setInterval(load, 60_000); // the code rotates every 10 min
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (pairedTick > 0) get<Pairing>("/api/pairing").then((p) => p && setInfo(p));
  }, [pairedTick]);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpenedAt(null), 120_000);
    return () => clearTimeout(t);
  }, [open]);

  if (!info) return null;
  if (info.paired > 0 && !open)
    return (
      <Button variant="outline" size="lg" className="h-14 self-start text-lg" onClick={() => setOpenedAt(pairedTick)}>
        Handy verbinden
      </Button>
    );
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        {/* expires in the URL busts the cache whenever the code rotates; next/image is pointless in a static export */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/pairing/qr.png?v=${encodeURIComponent(info.expires)}`} alt="QR-Code zum Verbinden" className="size-40 bg-white p-2" />
        <div className="text-lg">
          <div className="font-semibold">Mit dem Handy scannen</div>
          <div className="text-muted-foreground">um Einkauf, Termine und Anzeige einzustellen.</div>
        </div>
      </CardContent>
    </Card>
  );
}
