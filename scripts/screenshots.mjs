// Screenshots of display + phone views via Chrome DevTools Protocol (runs inside the container of scripts/screenshots.sh).
// node scripts/screenshots.mjs <session-token> <outdir>
import { writeFileSync } from "node:fs";

const [token, out] = process.argv.slice(2);
const BASE = "http://127.0.0.1:8085";
const D = { w: 1920, h: 1080, mobile: false };
const P = { w: 412, h: 915, mobile: true };
const key = (ch) => `[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === ${JSON.stringify(ch)})?.click()`;
const click = (text) => `[...document.querySelectorAll("button")].find((b) => b.textContent.includes(${JSON.stringify(text)}))?.click()`;
const shots = [
  { name: "display", path: "/", ...D, wait: 6000 },
  { name: "display-silvester", path: "/?date=2026-12-31", ...D, wait: 6000 },
  { name: "display-wlan-liste", path: "/", ...D, wait: 5000, js: [click("WLAN")], jsWait: 2000 },
  { name: "display-wlan-passwort", path: "/", ...D, wait: 5000, js: [[click("WLAN"), 2500], [click("Nachbar-WLAN"), 1000], key("⇧ Groß"), ..."Sommer2026".split("").map(key)], jsWait: 800 },
  { name: "display-wlan-verbunden", path: "/", ...D, wait: 5000, js: [[click("WLAN"), 2500], [click("Nachbar-WLAN"), 1000], key("⇧ Groß"), ..."Sommer2026".split("").map(key), [key("Verbinden"), 1500]], jsWait: 300 },
  { name: "phone-einkauf", path: "/admin/einkauf/", ...P, wait: 3000 },
  { name: "phone-einkauf-bearbeiten", path: "/admin/einkauf/", ...P, wait: 3000, js: [click("Brot vom Bäcker")], jsWait: 800 },
  { name: "phone-einkauf-rueckgaengig", path: "/admin/einkauf/", ...P, wait: 3000, js: [`document.querySelector('[aria-label="Milch löschen"]').click()`], jsWait: 1200 },
  { name: "phone-todos", path: "/admin/todos/", ...P, wait: 3000 },
  { name: "phone-einstellungen", path: "/admin/einstellungen/", ...P, h: 1900, wait: 5000 },
  { name: "phone-nicht-erreichbar", path: "/admin/einkauf/", ...P, wait: 3000, failMe: true },
  { name: "phone-verbunden", path: "PAIR", ...P, wait: 900 },
];

const target = await (await fetch("http://127.0.0.1:9222/json/new?about:blank", { method: "PUT" })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) pending.get(m.id)(m);
  // simulated "phone not in the home Wi-Fi": /api/me fails
  if (m.method === "Fetch.requestPaused") send("Fetch.failRequest", { requestId: m.params.requestId, errorReason: "InternetDisconnected" });
});
const send = (method, params = {}) =>
  new Promise((resolve) => {
    pending.set(++id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Network.enable");
await send("Network.setCookie", { name: "dd_session", value: token, url: BASE, httpOnly: true, sameSite: "Strict" });
for (const s of shots) {
  let path = s.path;
  if (path === "PAIR") path = new URL((await (await fetch(BASE + "/api/pairing")).json()).url).pathname + new URL((await (await fetch(BASE + "/api/pairing")).json()).url).search;
  if (s.failMe) await send("Fetch.enable", { patterns: [{ urlPattern: "*/api/me*" }] });
  await send("Emulation.setDeviceMetricsOverride", { width: s.w, height: s.h, deviceScaleFactor: 1, mobile: s.mobile });
  await send("Page.navigate", { url: BASE + path });
  await sleep(s.wait);
  for (const step of s.js ?? []) {
    const [js, ms] = Array.isArray(step) ? step : [step, 150];
    await send("Runtime.evaluate", { expression: js });
    await sleep(ms);
  }
  if (s.jsWait) await sleep(s.jsWait);
  const { result } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${out}/${s.name}.png`, Buffer.from(result.data, "base64"));
  if (s.failMe) await send("Fetch.disable");
  console.log("shot", s.name);
}
ws.close();
