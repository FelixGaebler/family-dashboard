// Screenshots of display + phone views via Chrome DevTools Protocol (runs inside the container of scripts/screenshots.sh).
// node scripts/screenshots.mjs <session-token> <outdir>
import { writeFileSync } from "node:fs";

const [token, out] = process.argv.slice(2);
const BASE = "http://127.0.0.1:8085";
const shots = [
  { name: "display", path: "/", w: 1920, h: 1080, mobile: false, wait: 6000 },
  { name: "display-silvester", path: "/?date=2026-12-31", w: 1920, h: 1080, mobile: false, wait: 6000 },
  { name: "phone-einkauf", path: "/admin/einkauf/", w: 412, h: 915, mobile: true, wait: 3000 },
  { name: "phone-todos", path: "/admin/todos/", w: 412, h: 915, mobile: true, wait: 3000 },
  { name: "phone-einstellungen", path: "/admin/einstellungen/", w: 412, h: 1900, mobile: true, wait: 5000 },
];

const target = await (await fetch("http://127.0.0.1:9222/json/new?about:blank", { method: "PUT" })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) pending.get(m.id)(m);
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
  await send("Emulation.setDeviceMetricsOverride", { width: s.w, height: s.h, deviceScaleFactor: 1, mobile: s.mobile });
  await send("Page.navigate", { url: BASE + s.path });
  await sleep(s.wait);
  const { result } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`${out}/${s.name}.png`, Buffer.from(result.data, "base64"));
  console.log("shot", s.name);
}
ws.close();
