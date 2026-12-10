"use client";

import { useEffect, useState } from "react";

const tz = "Europe/Berlin";
const time = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: tz });
const weekday = new Intl.DateTimeFormat("de-DE", { weekday: "long", timeZone: tz });
const date = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", timeZone: tz });

export function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(tick);
  }, []);
  return (
    <div className="flex min-w-0 items-end gap-8">
      {/* Fraunces has no tabular figures: fixed-width cells keep the clock (and the date beside it) from shifting */}
      <div suppressHydrationWarning className="flex font-heading text-[9rem] font-semibold leading-[0.85] tracking-tight">
        {[...time.format(now)].map((ch, i) => (
          <span key={i} className={`inline-block text-center ${ch === ":" ? "w-[0.27em]" : "w-[0.56em]"}`}>
            {ch}
          </span>
        ))}
      </div>
      {/* weekday and date on two lines: same width every day, the weather is never pushed off screen */}
      <div suppressHydrationWarning className="whitespace-nowrap pb-2 font-heading text-4xl font-normal leading-tight">
        {weekday.format(now)}
        <br />
        {date.format(now)}
      </div>
    </div>
  );
}
