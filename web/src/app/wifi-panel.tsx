"use client";

import { useEffect, useState } from "react";
import { Lock, RefreshCw, Wifi, WifiHigh, WifiLow, WifiOff, WifiZero } from "lucide-react";
import { Button } from "@/components/ui/button";
import { get, post } from "@/lib/api";
import { TouchKeyboard } from "./touch-keyboard";

type Network = { ssid: string; signal: number; secured: boolean; active: boolean };
type Status = { connectivity: string; ssid: string; networks: Network[] };
type Result = "ok" | "wrong_password" | "not_found" | "failed";

// only a definite "no/limited internet" counts as offline; "unknown" (status not readable) must not raise false alarms
const online = (s: Status | null) => !s || !["none", "limited", "portal"].includes(s.connectivity);
const POLL_MS = 120_000;
const SNOOZE_MS = 600_000; // closed by hand while offline: don't pop up again for 10 min

function SignalIcon({ signal }: { signal: number }) {
  const Icon = signal >= 70 ? Wifi : signal >= 45 ? WifiHigh : signal >= 20 ? WifiLow : WifiZero;
  return <Icon className="size-8 shrink-0" aria-label={`Empfang ${signal} %`} />;
}

const message: Record<Exclude<Result, "ok">, string> = {
  wrong_password: "Das Passwort stimmt nicht. Bitte noch einmal eingeben.",
  not_found: "Dieses WLAN ist gerade nicht in Reichweite.",
  failed: "Verbinden hat nicht geklappt. Bitte noch einmal versuchen.",
};

// Wi-Fi setup on the display: quiet button; opens by itself when there is no internet (e.g. first start at a new place).
export function WifiPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [open, setOpen] = useState(false);
  const [snoozed, setSnoozed] = useState(false);
  const [chosen, setChosen] = useState<Network | null>(null);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = () => get<Status>("/api/wifi").then((s) => s && setStatus(s));
  useEffect(() => {
    let misses = 0;
    const poll = () =>
      get<Status>("/api/wifi").then((s) => {
        if (!s) return;
        setStatus(s);
        misses = online(s) ? 0 : misses + 1;
        // two misses in a row (not just a blip) and not snoozed: open the setup
        if (misses >= 2 && !snoozed) setOpen(true);
      });
    poll();
    const t = setInterval(poll, POLL_MS);
    return () => clearInterval(t);
  }, [snoozed]);

  function close() {
    setOpen(false);
    setChosen(null);
    setPassword("");
    setNote("");
    if (!online(status)) {
      setSnoozed(true);
      setTimeout(() => setSnoozed(false), SNOOZE_MS);
    }
  }

  async function connect(n: Network, pw: string) {
    setBusy(true);
    setNote(`Verbinde mit „${n.ssid}“ …`);
    const res = await post("/api/wifi/connect", { ssid: n.ssid, password: pw });
    const r: Result = res?.ok ? ((await res.json()).result as Result) : "failed";
    setBusy(false);
    if (r === "ok") {
      setNote(`Verbunden mit „${n.ssid}“ ✓`);
      setChosen(null);
      setPassword("");
      load();
      setTimeout(close, 3000);
    } else {
      setNote(message[r]);
      if (r === "wrong_password") setPassword("");
    }
  }

  if (!open)
    return (
      <Button variant="ghost" className="h-12 gap-2 px-3 text-base text-muted-foreground" onClick={() => { setOpen(true); load(); }}>
        {online(status) ? <Wifi className="size-5" aria-hidden /> : <WifiOff className="size-5" aria-hidden />}
        {online(status) ? "WLAN" : "Kein Internet"}
      </Button>
    );

  return (
    <div className="fixed inset-0 z-50 flex flex-col gap-6 bg-background px-12 py-8">
      <div className="flex items-start justify-between gap-8">
        <div>
          <h1 className="font-heading text-5xl">WLAN einrichten</h1>
          {/* progress/result messages live up here: below the keyboard they would be off screen */}
          <p role="status" className={`mt-2 text-2xl ${note ? "font-bold text-foreground" : "text-muted-foreground"}`}>
            {note || (status?.ssid ? `Verbunden mit „${status.ssid}“${online(status) ? "" : " – aber ohne Internet"}` : "Nicht verbunden")}
          </p>
        </div>
        <Button variant="outline" className="h-16 px-8 text-2xl" onClick={close} disabled={busy}>
          Schließen
        </Button>
      </div>

      {!chosen ? (
        <>
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-3xl">Netz auswählen</h2>
            <Button variant="ghost" className="h-14 gap-2 text-xl" onClick={load}>
              <RefreshCw className="size-6" aria-hidden /> Neu suchen
            </Button>
          </div>
          <ul className="grid min-h-0 grid-cols-2 gap-3 overflow-y-auto">
            {status?.networks.map((n) => (
              <li key={n.ssid}>
                <Button
                  variant={n.active ? "default" : "outline"}
                  className="h-20 w-full justify-start gap-4 px-6 text-2xl"
                  onClick={() => (n.secured ? (setChosen(n), setNote(""), setPassword("")) : connect(n, ""))}
                  disabled={busy}
                >
                  <SignalIcon signal={n.signal} />
                  <span className="flex-1 truncate text-left">{n.ssid}</span>
                  {n.secured && <Lock className="size-6 shrink-0" aria-label="mit Passwort" />}
                </Button>
              </li>
            ))}
            {status && status.networks.length === 0 && <li className="text-2xl text-muted-foreground">Kein WLAN gefunden. „Neu suchen“ antippen.</li>}
          </ul>
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <h2 className="font-heading text-3xl">Passwort für „{chosen.ssid}“</h2>
          <div className="flex items-center gap-3">
            <div className="flex h-16 flex-1 items-center rounded-md border-2 border-input px-5 font-mono text-3xl" aria-live="polite">
              {password ? (show ? password : "•".repeat(password.length)) : <span className="text-muted-foreground">Passwort eingeben</span>}
            </div>
            <Button variant="outline" className="h-16 px-6 text-xl" onClick={() => setShow(!show)}>
              {show ? "Verbergen" : "Zeigen"}
            </Button>
          </div>
          <TouchKeyboard onKey={(c) => password.length < 63 && setPassword(password + c)} onBackspace={() => setPassword(password.slice(0, -1))} />
          <div className="flex gap-3">
            <Button variant="outline" className="h-16 px-8 text-2xl" onClick={() => (setChosen(null), setNote(""))} disabled={busy}>
              Zurück
            </Button>
            <Button className="h-16 flex-1 text-2xl" disabled={busy || password.length < 8} onClick={() => connect(chosen, password)}>
              Verbinden
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
