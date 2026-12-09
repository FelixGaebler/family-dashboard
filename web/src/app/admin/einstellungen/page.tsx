"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { get, put, type Settings, type Theme } from "@/lib/api";

const modes: { value: Theme["mode"]; label: string }[] = [
  { value: "light", label: "Hell" },
  { value: "dark", label: "Dunkel" },
  { value: "schedule", label: "Zeitplan" },
];

export default function Einstellungen() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [calendarText, setCalendarText] = useState("");
  const [status, setStatus] = useState("");
  const [version, setVersion] = useState("");

  useEffect(() => {
    get<Settings>("/api/admin/settings").then((s) => {
      if (!s) return;
      setSettings(s);
      setCalendarText(s.calendarUrls.join("\n"));
    });
    get<{ version: string }>("/api/version").then((v) => v && setVersion(v.version));
  }, []);

  async function save(next: Settings) {
    setStatus("Speichere …");
    const res = await put("/api/admin/settings", next);
    if (res?.ok) {
      const s: Settings = await res.json();
      setSettings(s);
      setCalendarText(s.calendarUrls.join("\n"));
      setStatus("Gespeichert ✓");
    } else {
      setStatus(res ? `Fehler: ${(await res.text()).trim()}` : "Keine Verbindung zum Display");
    }
  }

  return (
    <>
      <h1 className="font-heading text-3xl">Einstellungen</h1>
      {settings && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Kalender</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Label htmlFor="cal" className="font-normal text-muted-foreground">
                Ein iCal-Link pro Zeile (Google: „Privatadresse im iCal-Format“, Outlook: „Kalender veröffentlichen → ICS“).
              </Label>
              <Textarea id="cal" rows={4} value={calendarText} onChange={(e) => setCalendarText(e.target.value)} className="text-base" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
              <Button className="h-12 self-start text-lg" onClick={() => save({ ...settings, calendarUrls: calendarText.split("\n") })}>
                Kalender speichern
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Darstellung am Display</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-3 gap-2">
                {modes.map((m) => (
                  <Button
                    key={m.value}
                    variant={settings.theme.mode === m.value ? "default" : "outline"}
                    className="h-12 text-lg"
                    onClick={() => save({ ...settings, theme: { ...settings.theme, mode: m.value } })}
                  >
                    {m.label}
                  </Button>
                ))}
              </div>
              {settings.theme.mode === "schedule" && (
                <div className="flex flex-wrap items-end gap-3">
                  <Label className="flex flex-col items-start gap-1 font-normal">
                    Dunkel ab
                    <Input type="time" className="h-12 text-lg" value={settings.theme.darkFrom}
                      onChange={(e) => setSettings({ ...settings, theme: { ...settings.theme, darkFrom: e.target.value } })} />
                  </Label>
                  <Label className="flex flex-col items-start gap-1 font-normal">
                    Hell ab
                    <Input type="time" className="h-12 text-lg" value={settings.theme.darkTo}
                      onChange={(e) => setSettings({ ...settings, theme: { ...settings.theme, darkTo: e.target.value } })} />
                  </Label>
                  <Button className="h-12 text-lg" onClick={() => save(settings)}>Zeiten speichern</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Software</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1">
          <p className="text-lg">Version {version}</p>
          <p className="text-muted-foreground">Updates werden jede Nacht zwischen 3 und 4 Uhr automatisch installiert.</p>
        </CardContent>
      </Card>
      <p role="status" className="min-h-6 text-muted-foreground">{status}</p>
    </>
  );
}
