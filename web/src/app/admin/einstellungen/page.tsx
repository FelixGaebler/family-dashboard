"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { get, post, put, type Settings, type Theme } from "@/lib/api";

type CalStatus = { ok: boolean; events: number; error?: string };
type Device = { id: string; userAgent: string; created: number; current: boolean };
type Update = { version: string; pending: boolean; last?: { checked: string; result: string; version: string } };

const modes: { value: Theme["mode"]; label: string }[] = [
  { value: "light", label: "Hell" },
  { value: "dark", label: "Dunkel" },
  { value: "schedule", label: "Zeitplan" },
];
const when = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });

// Rough device name from the user agent, enough to tell phones apart.
function deviceName(ua: string) {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return ua.match(/Android [^;)]*;\s*([^;)]+?)(?: Build|\))/)?.[1] ?? "Android-Handy";
  if (/Macintosh/.test(ua)) return "Mac";
  return "Gerät";
}

// Each card saves on its own and confirms right there (✓ next to its title).
function Saved({ state }: { state: string }) {
  return <span role="status" className={`text-base font-normal ${state.startsWith("✓") ? "text-muted-foreground" : "text-destructive"}`}>{state}</span>;
}

export default function Einstellungen() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [calendarText, setCalendarText] = useState("");
  const [cal, setCal] = useState<CalStatus[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [update, setUpdate] = useState<Update | null>(null);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [resetOpen, setResetOpen] = useState(false);
  const [confirm, setConfirm] = useState("");

  const loadCal = () => get<CalStatus[]>("/api/admin/calendars").then((c) => c && setCal(c));
  const loadDevices = () => get<Device[]>("/api/admin/devices").then((d) => d && setDevices(d));
  const loadUpdate = () => get<Update>("/api/admin/update").then((u) => u && setUpdate(u));
  useEffect(() => {
    get<Settings>("/api/admin/settings").then((s) => {
      if (!s) return;
      setSettings(s);
      setCalendarText(s.calendarUrls.join("\n"));
    });
    loadCal();
    loadDevices();
    loadUpdate();
  }, []);

  async function save(card: string, next: Settings) {
    setSaved((m) => ({ ...m, [card]: "Speichere …" }));
    const res = await put("/api/admin/settings", next);
    if (!res?.ok) {
      const msg = res ? ((await res.text()).includes("calendar") ? "Ein Link ist kein gültiger Kalender-Link (https://…)" : "Ungültige Eingabe") : "Keine Verbindung zum Display";
      return setSaved((m) => ({ ...m, [card]: msg }));
    }
    const s: Settings = await res.json();
    setSettings(s);
    setCalendarText(s.calendarUrls.join("\n"));
    setSaved((m) => ({ ...m, [card]: "✓ gespeichert" }));
    if (card === "cal") loadCal();
  }

  async function requestUpdate() {
    const res = await post("/api/admin/update");
    setSaved((m) => ({ ...m, update: res?.ok ? "✓ Update wird gesucht …" : "Keine Verbindung zum Display" }));
    setTimeout(loadUpdate, 20_000); // the updater writes its result within ~10-60 s
  }

  async function factoryReset() {
    const res = await post("/api/admin/reset", { confirm });
    if (res?.ok) location.replace("/admin/"); // this phone is unpaired now
    else setSaved((m) => ({ ...m, reset: "Nicht zurückgesetzt – Bestätigungswort prüfen" }));
  }

  return (
    <>
      <h1 className="font-heading text-3xl">Einstellungen</h1>
      {settings && (
        <>
          <Card>
            <CardHeader className="flex flex-row items-baseline justify-between">
              <CardTitle className="text-xl">Kalender</CardTitle>
              <Saved state={saved.cal ?? ""} />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Label htmlFor="cal" className="font-normal text-muted-foreground">
                Ein Kalender-Link pro Zeile. Google: Kalender-Einstellungen → „Privatadresse im iCal-Format“. Outlook: „Kalender veröffentlichen“ → ICS-Link.
              </Label>
              <Textarea id="cal" rows={3} value={calendarText} onChange={(e) => setCalendarText(e.target.value)} onBlur={() => calendarText !== settings.calendarUrls.join("\n") && save("cal", { ...settings, calendarUrls: calendarText.split("\n") })} className="text-base" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
              {cal.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {cal.map((c, i) => (
                    <li key={i} className={c.ok ? "text-muted-foreground" : "text-destructive"}>
                      Kalender {i + 1}: {c.ok ? `✓ ${c.events} Termine in den nächsten 7 Tagen` : `✗ ${c.error}`}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-baseline justify-between">
              <CardTitle className="text-xl">Darstellung am Display</CardTitle>
              <Saved state={saved.theme ?? ""} />
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-2">
                {modes.map((m) => (
                  <Button key={m.value} variant={settings.theme.mode === m.value ? "default" : "outline"} className="h-12 text-lg" onClick={() => save("theme", { ...settings, theme: { ...settings.theme, mode: m.value } })}>
                    {m.label}
                  </Button>
                ))}
              </div>
              {settings.theme.mode === "schedule" && (
                <div className="flex flex-wrap gap-3">
                  {(["darkFrom", "darkTo"] as const).map((k) => (
                    <Label key={k} className="flex flex-col items-start gap-1 font-normal">
                      {k === "darkFrom" ? "Dunkel ab" : "Hell ab"}
                      <Input type="time" className="h-12 text-lg" value={settings.theme[k]} onChange={(e) => e.target.value && save("theme", { ...settings, theme: { ...settings.theme, [k]: e.target.value } })} />
                    </Label>
                  ))}
                </div>
              )}
              <p className="text-muted-foreground">Im Dunkel-Modus wird auch die Helligkeit des Displays gedimmt.</p>
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Verbundene Handys</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y divide-border">
            {devices.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  {deviceName(d.userAgent)} {d.current && <span className="text-muted-foreground">(dieses Handy)</span>}
                  <span className="block text-sm text-muted-foreground">verbunden am {when.format(new Date(d.created * 1000))}</span>
                </span>
                {!d.current && (
                  <Button variant="outline" className="h-11" onClick={() => post(`/api/admin/devices/${d.id}/delete`).then(loadDevices)}>
                    Entfernen
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-baseline justify-between">
          <CardTitle className="text-xl">Software</CardTitle>
          <Saved state={saved.update ?? ""} />
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-lg">Version {update?.version}</p>
          {update?.last && (
            <p className="text-muted-foreground">
              Zuletzt geprüft {when.format(new Date(update.last.checked))}: {update.last.result}
            </p>
          )}
          <p className="text-muted-foreground">Updates werden jede Nacht zwischen 3 und 4 Uhr automatisch installiert.</p>
          <Button variant="outline" className="h-12 self-start text-lg" disabled={update?.pending} onClick={requestUpdate}>
            {update?.pending ? "Update läuft …" : "Jetzt aktualisieren"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-baseline justify-between">
          <CardTitle className="text-xl">Zurücksetzen</CardTitle>
          <Saved state={saved.reset ?? ""} />
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-muted-foreground">Löscht Einkauf, To-dos, Kalender, Einstellungen und trennt alle Handys. Das WLAN bleibt eingerichtet.</p>
          {!resetOpen ? (
            <Button variant="outline" className="h-12 self-start text-lg" onClick={() => setResetOpen(true)}>
              Auf Werkseinstellungen zurücksetzen …
            </Button>
          ) : (
            <>
              <Label className="flex flex-col items-start gap-1 font-normal">
                Zum Bestätigen ZURÜCKSETZEN eintippen
                <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-12 text-lg" autoCapitalize="characters" />
              </Label>
              <div className="flex gap-2">
                <Button variant="outline" className="h-12 text-lg" onClick={() => (setResetOpen(false), setConfirm(""))}>Abbrechen</Button>
                <Button variant="destructive" className="h-12 text-lg" disabled={confirm !== "ZURÜCKSETZEN"} onClick={factoryReset}>
                  Alles löschen
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
