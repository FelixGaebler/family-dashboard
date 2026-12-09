"use client";

import { useEffect, useState } from "react";

const tz = "Europe/Berlin";
const time = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: tz });
const date = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: tz });

export function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(tick);
  }, []);
  return (
    <div className="flex items-end gap-8">
      <div suppressHydrationWarning className="font-heading text-[9rem] font-semibold leading-[0.85] tabular-nums tracking-tight">
        {time.format(now)}
      </div>
      <div suppressHydrationWarning className="pb-2 font-heading text-4xl font-normal">
        {date.format(now)}
      </div>
    </div>
  );
}
