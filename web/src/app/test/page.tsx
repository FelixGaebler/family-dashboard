"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { get, put } from "@/lib/api";
import { adventSunday, easterDay } from "@/lib/season";

const nice = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" });
const show = (d: string) => nice.format(new Date(`${d}T12:00:00+01:00`));

// Presets for the next occurrence of each holiday.
function presets(now: Date): [string, string][] {
  const y = Number(new Intl.DateTimeFormat("sv-SE", { year: "numeric", timeZone: "Europe/Berlin" }).format(now));
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(now);
  const ey = easterDay(y, 1) < today ? y + 1 : y; // Easter Monday passed: next year's Easter
  return [
    ["1. Advent: eine Kerze", adventSunday(y, 1)],
    ["3. Advent: drei Kerzen", adventSunday(y, 3)],
    ["Heiligabend: Weihnachtsbaum", `${y}-12-24`],
    ["28.12.: Baum nadelt", `${y}-12-28`],
    ["30.12.: Baum ist braun", `${y}-12-30`],
    ["Silvester: Diskokugel + Feuerwerk", `${y}-12-31`],
    ["Neujahr: Feuerwerk", `${y + 1}-01-01`],
    ["Karfreitag: Osternest", easterDay(ey, -2)],
    ["Ostersonntag", easterDay(ey)],
  ];
}

// Phone test page: makes the display pretend another date, so the holiday decorations can be checked.
export default function TestPage() {
  const router = useRouter();
  const [paired, setPaired] = useState<boolean | null>(null);
  const [active, setActive] = useState("");
  const [custom, setCustom] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", matchMedia("(prefers-color-scheme: dark)").matches);
    get<{ paired: boolean }>("/api/me").then((m) => setPaired(m?.paired ?? false));
    get<{ previewDate: string }>("/api/settings").then((s) => s && setActive(s.previewDate));
  }, []);

  async function preview(date: string) {
    const res = await put("/api/admin/preview", { date });
    if (!res?.ok) {
      setStatus(res ? `Fehler: ${(await res.text()).trim()}` : "Keine Verbindung zum Display");
      return;
    }
    setActive(date);
    setStatus(date ? "Das Display zeigt das jetzt an. Nach 10 Minuten springt es von selbst auf heute zurück." : "Das Display zeigt wieder den heutigen Tag.");
  }

  if (paired === null) return <main className="p-6 text-lg">Lade …</main>;
  if (!paired)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6 text-lg">
        <h1 className="font-heading text-2xl">Feiertage testen</h1>
        <p className="text-muted-foreground">Dieses Handy ist noch nicht verbunden. Am Display auf „Handy verbinden“ tippen und den QR-Code scannen.</p>
      </main>
    );

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4 pb-10">
      <h1 className="font-heading text-2xl">Feiertage testen</h1>
      <p className="text-muted-foreground">Tippe einen Tag an: Das Display tut so, als wäre heute dieser Tag, und der Spatz sagt etwas dazu.</p>
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{active ? `Display zeigt: ${show(active)}` : "Display zeigt: heute"}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {presets(new Date()).map(([label, date]) => (
            <Button key={date} variant={active === date ? "default" : "outline"} className="h-auto justify-between gap-3 py-3 text-left text-base" onClick={() => preview(date)}>
              <span>{label}</span>
              <span className={active === date ? "" : "text-muted-foreground"}>{show(date)}</span>
            </Button>
          ))}
          <div className="mt-2 flex gap-2">
            <Input type="date" className="h-12 text-lg" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Eigenes Datum" />
            <Button className="h-12 text-lg" disabled={!custom} onClick={() => preview(custom)}>
              Anzeigen
            </Button>
          </div>
          <Button variant="secondary" className="mt-2 h-12 text-lg" onClick={() => preview("")}>
            Zurück zu heute
          </Button>
        </CardContent>
      </Card>
      <p role="status" className="min-h-6 text-muted-foreground">{status}</p>
      <Button variant="ghost" className="self-start" onClick={() => router.push("/admin/")}>
        Zur Verwaltung
      </Button>
    </main>
  );
}
