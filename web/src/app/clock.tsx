"use client";

import { useEffect, useState } from "react";

const time = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const date = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" });

export function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(tick);
  }, []);
  return (
    <div>
      <div suppressHydrationWarning className="text-7xl font-semibold tabular-nums tracking-tight">{time.format(now)}</div>
      <div suppressHydrationWarning className="text-2xl text-muted-foreground">{date.format(now)}</div>
    </div>
  );
}
