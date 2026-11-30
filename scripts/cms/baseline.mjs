// Phase 0: visual and text baseline of the public site (read-only).
//
//   node scripts/cms/baseline.mjs [outDir] [--site=https://drawtiq.com] [--chrome=path]
//
// Drives the locally installed Chrome over the DevTools protocol (no extra
// downloads). For every public route it saves full-page screenshots at 375,
// 768 and 1440 px in light and dark mode, plus the visible text, and writes
// manifest.json. Reduced motion is emulated so captures are deterministic,
// and /api/analytics is blocked so the run does not count as visits.
// Re-run after each phase with a different outDir and compare.

import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")));
const outDir = process.argv.slice(2).find((a) => !a.startsWith("--")) || ".cms-phase0/baseline";
const SITE = (args.site || "https://drawtiq.com").replace(/\/$/, "");
const CHROME = args.chrome || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const DATA = args.data || ".cms-phase0/data";
const PORT = 9333;

const WIDTHS = [
  { name: "mobile", width: 375, height: 812, mobile: true },
  { name: "tablet", width: 768, height: 1024, mobile: false },
  { name: "desktop", width: 1440, height: 900, mobile: false },
];
// The site has no automatic dark mode: the theme toggle stores
// "drawtiq-theme" in localStorage and the init script applies it. Each scheme
// sets that value before any page script runs. --schemes=dark re-captures one.
const SCHEMES = (args.schemes || "light,dark").split(",");

// ---------------------------------------------------------------------------
// Routes: fixed pages plus every published record in the data export
// ---------------------------------------------------------------------------
const read = (table) => JSON.parse(readFileSync(join(DATA, `${table}.json`), "utf8"));
const roleSlug = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "role";
const routes = [
  "/", "/about", "/work", "/services", "/pricing", "/team", "/careers", "/insights", "/contact", "/design-review",
  "/service-ui-ux", "/service-graphic-design", "/service-motion-design", "/service-video-editing",
  "/services/digital-product-design", "/services/brand-identity",
  ...read("projects").map((p) => `/case-study/${p.slug}`),
  ...read("blog_posts").map((p) => `/insights/${p.slug}`),
  ...read("careers_roles").flatMap((r) => {
    const slug = r.slug?.trim() || roleSlug(r.title);
    return [`/careers/${slug}`, `/careers/${slug}/apply`];
  }),
  "/this-page-does-not-exist",
];

// ---------------------------------------------------------------------------
// Minimal DevTools protocol client
// ---------------------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const profile = mkdtempSync(join(tmpdir(), "drawtiq-baseline-"));
  const chrome = spawn(CHROME, [
    "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--hide-scrollbars", "about:blank",
  ], { stdio: "ignore" });
  for (let i = 0; i < 50; i++) {
    try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); return chrome; } catch { await sleep(200); }
  }
  throw new Error("Chrome did not start");
}

async function connect() {
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) listeners.forEach((fn) => fn(msg));
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  const once = (method, timeout = 30000) => new Promise((resolve) => {
    const timer = setTimeout(() => { listeners.delete(fn); resolve(null); }, timeout);
    const fn = (msg) => { if (msg.method === method) { clearTimeout(timer); listeners.delete(fn); resolve(msg.params); } };
    listeners.add(fn);
  });
  return { send, once, listeners, close: () => ws.close() };
}

// ---------------------------------------------------------------------------
// Capture
// ---------------------------------------------------------------------------
const slugOf = (route) => (route === "/" ? "home" : route.replace(/^\//, "").replace(/[^a-z0-9]+/gi, "_"));

mkdirSync(join(outDir, "screens"), { recursive: true });
mkdirSync(join(outDir, "text"), { recursive: true });

const chrome = await launch();
const cdp = await connect();
await cdp.send("Page.enable");
await cdp.send("Runtime.enable");
await cdp.send("Network.enable");
await cdp.send("Network.setBlockedURLs", { urls: ["*/api/analytics*"] });

let documentStatus = null;
cdp.listeners.add((msg) => {
  if (msg.method === "Network.responseReceived" && msg.params.type === "Document") documentStatus = msg.params.response.status;
});

// Keep captures of other schemes from an earlier run in the same folder.
const manifestPath = join(outDir, "manifest.json");
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")).shots.filter((s) => !SCHEMES.includes(s.scheme)) : [];
const manifest = { site: SITE, capturedAt: new Date().toISOString(), reducedMotion: true, themeVia: "localStorage drawtiq-theme", routes: routes.length, shots: previous };
let themeScript = null;
let done = 0;
const total = routes.length * WIDTHS.length * SCHEMES.length;

for (const viewport of WIDTHS) {
  for (const scheme of SCHEMES) {
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: viewport.mobile });
    await cdp.send("Emulation.setEmulatedMedia", { features: [
      { name: "prefers-color-scheme", value: scheme },
      { name: "prefers-reduced-motion", value: "reduce" },
    ] });
    if (themeScript) await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: themeScript });
    ({ identifier: themeScript } = await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `try { localStorage.setItem("drawtiq-theme", ${JSON.stringify(scheme)}); } catch (e) {}`,
    }));

    for (const route of routes) {
      documentStatus = null;
      const loaded = cdp.once("Page.loadEventFired", 45000);
      await cdp.send("Page.navigate", { url: SITE + route });
      await loaded;
      await sleep(1200);
      // Walk the page so scroll-triggered content renders, then return to top.
      await cdp.send("Runtime.evaluate", { awaitPromise: true, expression: `(async () => {
        const step = Math.max(300, innerHeight * 0.8);
        for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
        scrollTo(0, 0); await new Promise(r => setTimeout(r, 600));
      })()` });
      const { result } = await cdp.send("Runtime.evaluate", { returnByValue: true, expression: `({
        height: Math.min(document.documentElement.scrollHeight, 20000),
        title: document.title,
        h1: [...document.querySelectorAll("h1")].map(h => h.innerText.replace(/\\s+/g, " ").trim()),
        theme: document.documentElement.dataset.theme || "light",
        text: document.body.innerText
      })` });
      const info = result.value;
      const file = `${slugOf(route)}.${viewport.name}.${scheme}.jpg`;
      const shot = await cdp.send("Page.captureScreenshot", {
        format: "jpeg", quality: 70, captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: viewport.width, height: info.height, scale: 1 },
      });
      writeFileSync(join(outDir, "screens", file), Buffer.from(shot.data, "base64"));
      if (scheme === "light") writeFileSync(join(outDir, "text", `${slugOf(route)}.${viewport.name}.txt`), info.text);
      manifest.shots.push({ route, viewport: viewport.name, scheme, theme: info.theme, file, status: documentStatus, height: info.height, title: info.title, h1: info.h1 });
      done++;
      if (done % 20 === 0 || done === total) console.log(`${done}/${total} ${viewport.name} ${scheme} ${route}`);
    }
  }
}

writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
cdp.close();
chrome.kill();
console.log(`Done: ${done} screenshots of ${routes.length} routes in ${outDir}`);
