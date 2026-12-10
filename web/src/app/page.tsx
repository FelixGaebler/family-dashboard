"use client";

import { useEffect, useState } from "react";
import { get, getWithAge, type CalendarEvent, type Lists } from "@/lib/api";
import { weatherLabel, type Weather } from "@/lib/weather";
import { parseDay, previewDate, season } from "@/lib/season";
import { Buddy } from "./buddy";
import { Decor, Fireworks } from "./decor";
import { Clock } from "./clock";
import { ListCard } from "./list-card";
import { PairingCard } from "./pairing-card";
import { WeatherIcon } from "./weather-icon";
import { WifiPanel } from "./wifi-panel";

const tz = "Europe/Berlin";
const dayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: tz });
const dayName = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: tz });
const shortDay = new Intl.DateTimeFormat("de-DE", { weekday: "short", timeZone: tz });
const timeFmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: tz });

// "Heute" / "Morgen" read faster than a date for the next two days.
function dayHeading(start: Date) {
  const today = dayKey.format(new Date());
  const tomorrow = dayKey.format(new Date(Date.now() + 86_400_000));
  const k = dayKey.format(start);
  return k === today ? "Heute" : k === tomorrow ? "Morgen" : dayName.format(start);
}

function groupByDay(events: CalendarEvent[]) {
  const days = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    const key = dayHeading(new Date(e.start));
    days.set(key, [...(days.get(key) ?? []), e]);
  }
  return [...days];
}

export default function Dashboard() {
  const [weather, setWeather] = useState<Weather | null>(null);
  // when the weather was last fetched from the internet (server cache age); old = no connection
  const [weatherAt, setWeatherAt] = useState<Date | null>(null);
  const [calendars, setCalendars] = useState(0);
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [lists, setLists] = useState<Lists>({ shopping: [], todos: [] });
  const [pairedTick, setPairedTick] = useState(0);
  // ?date=YYYY-MM-DD previews the seasonal decoration; the day is re-evaluated with the 5-minute data refresh
  const [day, setDay] = useState<Date | null>(null);
  // preview: ?date= in the URL, or a test date set from the phone (/test/, expires on the server after 10 min)
  const [serverPreview, setServerPreview] = useState<Date | null>(null);
  const preview = (typeof location === "undefined" ? null : previewDate(location.search)) ?? serverPreview;
  const s = season(preview ?? day ?? new Date());

  useEffect(() => {
    // Keep the last good data on failure (offline: show what we had).
    const loadLists = () => get<Lists>("/api/lists").then((l) => l && setLists(l));
    const loadRemote = () => {
      getWithAge<Weather>("/api/weather").then((r) => {
        if (!r) return;
        setWeather(r.data);
        setWeatherAt(new Date(Date.now() - r.age * 1000));
      });
      get<CalendarEvent[]>("/api/calendar").then((e) => e && setEvents(e));
    };
    // Theme schedule is evaluated by the server; recheck every minute and on settings changes.
    const loadTheme = () =>
      get<{ dark: boolean; previewDate: string; calendars: number }>("/api/settings").then((s) => {
        if (!s) return;
        document.documentElement.classList.toggle("dark", s.dark);
        setServerPreview(parseDay(s.previewDate));
        setCalendars(s.calendars);
      });
    loadLists();
    loadRemote();
    loadTheme();
    const timer = setInterval(() => {
      loadRemote();
      setDay(new Date());
    }, 300_000);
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
    // Kiosk: no double-tap zoom, no text selection, no long-press context menu.
    <main
      className="grid h-dvh touch-manipulation select-none grid-rows-[auto_1fr_auto] gap-6 px-12 pt-8 pb-10"
      onContextMenu={(e) => e.preventDefault()}
    >
      <header className="flex items-end justify-between gap-6">
        <Clock />
        {weather && (
          <div className="flex shrink-0 items-end gap-6">
            <div className="flex items-center gap-4">
              <WeatherIcon code={weather.current.weather_code} className="size-20" />
              <div>
                <div className="font-heading text-6xl font-medium leading-none">{Math.round(weather.current.temperature_2m)}°</div>
                <div className="mt-1 whitespace-nowrap text-xl text-muted-foreground">
                  {weatherLabel(weather.current.weather_code)} · bis {Math.round(weather.daily.temperature_2m_max[0])}°
                </div>
                {weatherAt && day && day.getTime() - weatherAt.getTime() > 30 * 60_000 && (
                  <div className="mt-1 text-lg text-destructive">Stand {timeFmt.format(weatherAt)} · keine Internetverbindung</div>
                )}
              </div>
            </div>
            <ul className="flex gap-4 text-center">
              {weather.daily.time.slice(1, 4).map((day, i) => (
                <li key={day} className="flex flex-col items-center gap-1">
                  <span className="text-lg text-muted-foreground">{shortDay.format(new Date(day))}</span>
                  <WeatherIcon code={weather.daily.weather_code[i + 1]} className="size-9" />
                  <span className="whitespace-nowrap text-lg tabular-nums">
                    {Math.round(weather.daily.temperature_2m_max[i + 1])}° <span className="text-muted-foreground">{Math.round(weather.daily.temperature_2m_min[i + 1])}°</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </header>

      {/* without any calendar the appointments column is left out (its empty text was meant for the family, not the reader) */}
      <div className={`grid min-h-0 gap-12 border-t border-border pt-6 ${calendars > 0 ? "grid-cols-[1.3fr_1fr_1fr]" : "grid-cols-2"}`}>
        {calendars > 0 && (
        <section className="flex min-h-0 flex-col">
          <h2 className="mb-3 font-heading text-3xl font-medium">Termine</h2>
          <div className="flex min-h-0 flex-col gap-5 overflow-y-auto">
            {events?.length === 0 && <p className="text-2xl text-muted-foreground">Die nächsten 7 Tage sind frei.</p>}
            {events === null && <p className="text-2xl text-muted-foreground">Termine konnten nicht geladen werden.</p>}
            {groupByDay(events ?? []).map(([day, list]) => (
              <div key={day}>
                <div className="mb-1 text-2xl font-bold">{day}</div>
                <ul className="flex flex-col gap-1">
                  {list.map((e, i) => (
                    <li key={i} className="flex gap-5 py-0.5 text-2xl">
                      <span className="w-24 shrink-0 tabular-nums text-muted-foreground">{e.allDay ? "ganztags" : timeFmt.format(new Date(e.start))}</span>
                      <span>{e.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
        )}
        <ListCard list="shopping" title="Einkauf" items={lists.shopping} />
        <ListCard list="todos" title="To-dos" items={lists.todos} />
      </div>

      <footer className="flex items-end justify-between">
        <div className="relative flex flex-col">
          <div className="flex items-end gap-12 pl-2">
            <Buddy data={{ weather, events, lists }} dateOverride={preview} besideProps={s !== null && s.kind !== "newyear"} />
            <Decor season={s} />
          </div>
          {/* the shelf the sparrow (and the seasonal props) stand on */}
          <div className="h-3 w-[34rem] rounded-sm border-b-4 border-shelf-edge bg-shelf" />
          {(s?.kind === "silvester" || s?.kind === "newyear") && <Fireworks className="absolute bottom-16 left-[55rem] h-36 w-auto" />}
        </div>
        <div className="mb-6 flex items-center gap-2">
          <WifiPanel />
          <PairingCard pairedTick={pairedTick} />
        </div>
      </footer>
    </main>
  );
}
