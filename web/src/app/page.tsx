"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { get, type CalendarEvent, type Lists } from "@/lib/api";
import { weatherLabel, type Weather } from "@/lib/weather";
import { Clock } from "./clock";
import { ListCard } from "./list-card";
import { PairingCard } from "./pairing-card";

const tz = "Europe/Berlin";
const dayFmt = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "numeric", timeZone: tz });
const shortDay = new Intl.DateTimeFormat("de-DE", { weekday: "short", timeZone: tz });
const timeFmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: tz });

function groupByDay(events: CalendarEvent[]) {
  const days = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    const key = dayFmt.format(new Date(e.start));
    days.set(key, [...(days.get(key) ?? []), e]);
  }
  return [...days];
}

export default function Dashboard() {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [lists, setLists] = useState<Lists>({ shopping: [], todos: [] });
  const [pairedTick, setPairedTick] = useState(0);

  useEffect(() => {
    // Keep the last good data on failure (offline: show what we had).
    const loadLists = () => get<Lists>("/api/lists").then((l) => l && setLists(l));
    const loadRemote = () => {
      get<Weather>("/api/weather").then((w) => w && setWeather(w));
      get<CalendarEvent[]>("/api/calendar").then((e) => e && setEvents(e));
    };
    // Theme schedule is evaluated by the server; recheck every minute and on settings changes.
    const loadTheme = () =>
      get<{ dark: boolean }>("/api/settings").then((s) => s && document.documentElement.classList.toggle("dark", s.dark));
    loadLists();
    loadRemote();
    loadTheme();
    const timer = setInterval(loadRemote, 300_000);
    const themeTimer = setInterval(loadTheme, 60_000);
    // EventSource reconnects by itself; refetch lists on reconnect too, we may have missed events.
    const stream = new EventSource("/api/stream");
    stream.onopen = loadLists;
    stream.onmessage = (e) => {
      if (e.data === "lists") loadLists();
      if (e.data === "settings") {
        loadTheme();
        loadRemote(); // calendar URLs may have changed
      }
      if (e.data === "paired") setPairedTick((n) => n + 1);
    };
    return () => {
      clearInterval(timer);
      clearInterval(themeTimer);
      stream.close();
    };
  }, []);

  return (
    <main className="grid h-dvh grid-cols-3 gap-4 p-4">
      <section className="flex flex-col gap-4">
        <Card>
          <CardContent>
            <Clock />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Wetter</CardTitle>
          </CardHeader>
          <CardContent>
            {weather ? (
              <>
                <div className="text-5xl font-semibold">{Math.round(weather.current.temperature_2m)}°</div>
                <div className="mb-4 text-lg text-muted-foreground">{weatherLabel(weather.current.weather_code)}</div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {weather.daily.time.map((day, i) => (
                    <div key={day}>
                      <div className="font-medium">{shortDay.format(new Date(day))}</div>
                      <div className="text-sm text-muted-foreground">{weatherLabel(weather.daily.weather_code[i])}</div>
                      <div>
                        {Math.round(weather.daily.temperature_2m_max[i])}° / {Math.round(weather.daily.temperature_2m_min[i])}°
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-muted-foreground">Kein Wetter verfügbar</p>
            )}
          </CardContent>
        </Card>
        <PairingCard pairedTick={pairedTick} />
      </section>

      <Card className="min-h-0">
        <CardHeader>
          <CardTitle className="text-xl">Termine</CardTitle>
        </CardHeader>
        <CardContent className="flex min-h-0 flex-col gap-4 overflow-y-auto">
          {events?.length === 0 && <p className="text-muted-foreground">Keine Termine in den nächsten 7 Tagen</p>}
          {events === null && <p className="text-muted-foreground">Kein Kalender verfügbar</p>}
          {groupByDay(events ?? []).map(([day, list]) => (
            <div key={day}>
              <div className="mb-1 font-semibold">{day}</div>
              <ul className="flex flex-col gap-1">
                {list.map((e, i) => (
                  <li key={i} className="flex gap-3 text-lg">
                    <span className="w-14 shrink-0 tabular-nums text-muted-foreground">
                      {e.allDay ? "ganzt." : timeFmt.format(new Date(e.start))}
                    </span>
                    <span>{e.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>

      <section className="flex min-h-0 flex-col gap-4">
        <ListCard list="shopping" title="Einkauf" items={lists.shopping} />
        <ListCard list="todos" title="To-dos" items={lists.todos} />
      </section>
    </main>
  );
}
