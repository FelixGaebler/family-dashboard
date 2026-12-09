"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { isNight, sayings, type SayInput } from "@/lib/sayings";
import { Sparrow } from "./sparrow";

const SLOT_MIN = 10; // a new line every 10 minutes ...
const TALK_MIN = 2; // ... shown for 2 minutes, then the bubble disappears again

// The sparrow on the shelf. Speaks now and then, sleeps at night, a tap makes it say the next line.
export function Buddy({ data }: { data: Omit<SayInput, "now"> }) {
  const [now, setNow] = useState(() => new Date());
  const [tap, setTap] = useState<{ at: number; n: number }>({ at: 0, n: 0 });
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const minutes = Math.floor(now.getTime() / 60_000);
  const tapped = now.getTime() - tap.at < 60_000;
  const night = isNight(now);
  const talking = tapped || (!night && minutes % SLOT_MIN < TALK_MIN);
  const lines = sayings({ ...data, now });
  const line = lines[(Math.floor(minutes / SLOT_MIN) + tap.n) % lines.length];

  return (
    <Button
      variant="ghost"
      className="h-auto items-end justify-start self-start gap-5 whitespace-normal p-0 text-left hover:bg-transparent"
      onClick={() => {
        const t = Date.now();
        setNow(new Date(t));
        setTap((p) => ({ at: t, n: p.n + 1 }));
      }}
      aria-label="Spatz antippen"
    >
      <Sparrow pose={talking ? "talk" : night ? "sleep" : "idle"} className="relative top-1 size-40 shrink-0" />
      {talking && line && (
        <p className="bubble relative mb-10 max-w-[30rem] rounded-2xl bg-card px-7 py-5 font-heading text-3xl leading-snug text-card-foreground">
          {line}
        </p>
      )}
    </Button>
  );
}
