// Compares two baseline captures made by baseline.mjs (read-only).
//
//   node scripts/cms/compare-baselines.mjs <beforeDir> <afterDir> [reportFile]
//
// Text: line-level differences of the visible text per route and width.
// Screens: fraction of pixels that differ (per channel > 48) and the height
// change, measured in headless Chrome (no extra packages).

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [beforeDir, afterDir, reportFile = join(afterDir, "comparison.md")] = process.argv.slice(2);
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const PORT = 9334;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const before = JSON.parse(readFileSync(join(beforeDir, "manifest.json"), "utf8"));
const after = JSON.parse(readFileSync(join(afterDir, "manifest.json"), "utf8"));

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------
const lines = (file) =>
  existsSync(file)
    ? readFileSync(file, "utf8").split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean)
    : null;
const textDiffs = [];
for (const shot of before.shots.filter((s) => s.scheme === "light")) {
  const name = shot.file.replace(/\.light\.jpg$/, ".txt").replace(/\.(mobile|tablet|desktop)\.txt$/, ".$1.txt");
  const a = lines(join(beforeDir, "text", name));
  const b = lines(join(afterDir, "text", name));
  if (!a || !b) continue;
  const setA = new Map();
  a.forEach((l) => setA.set(l, (setA.get(l) || 0) + 1));
  const setB = new Map();
  b.forEach((l) => setB.set(l, (setB.get(l) || 0) + 1));
  const removed = [...setA].filter(([l, n]) => (setB.get(l) || 0) < n).map(([l]) => l);
  const added = [...setB].filter(([l, n]) => (setA.get(l) || 0) < n).map(([l]) => l);
  if (removed.length || added.length) textDiffs.push({ route: shot.route, viewport: shot.viewport, removed, added });
}

// ---------------------------------------------------------------------------
// Screens (pixel comparison inside headless Chrome)
// ---------------------------------------------------------------------------
const profile = mkdtempSync(join(tmpdir(), "drawtiq-compare-"));
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
let target;
for (let i = 0; i < 50 && !target; i++) {
  try { target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json(); } catch { await sleep(200); }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => (ws.onopen = resolve));
let id = 0;
const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const mid = ++id; pending.set(mid, resolve); ws.send(JSON.stringify({ id: mid, method, params })); });

await send("Runtime.evaluate", { expression: `window.diffImages = async (a, b) => {
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const [x, y] = await Promise.all([load(a), load(b)]);
  const w = Math.min(x.width, y.width), h = Math.min(x.height, y.height);
  const draw = (img) => { const c = new OffscreenCanvas(w, h); const g = c.getContext("2d"); g.drawImage(img, 0, 0); return g.getImageData(0, 0, w, h).data; };
  const p = draw(x), q = draw(y);
  let diff = 0, top = -1, bottom = -1;
  for (let i = 0; i < p.length; i += 4) {
    if (Math.abs(p[i] - q[i]) > 48 || Math.abs(p[i + 1] - q[i + 1]) > 48 || Math.abs(p[i + 2] - q[i + 2]) > 48) {
      diff++; const row = Math.floor(i / 4 / w); if (top < 0) top = row; bottom = row;
    }
  }
  return { ratio: diff / (w * h), heightBefore: x.height, heightAfter: y.height, top, bottom };
};` });

const screenDiffs = [];
for (const shot of before.shots) {
  const other = after.shots.find((s) => s.route === shot.route && s.viewport === shot.viewport && s.scheme === shot.scheme);
  if (!other) { screenDiffs.push({ ...shot, missing: true }); continue; }
  const a = `data:image/jpeg;base64,${readFileSync(join(beforeDir, "screens", shot.file)).toString("base64")}`;
  const b = `data:image/jpeg;base64,${readFileSync(join(afterDir, "screens", other.file)).toString("base64")}`;
  const res = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `diffImages(${JSON.stringify(a)}, ${JSON.stringify(b)})` });
  const r = res.result.result.value;
  screenDiffs.push({ route: shot.route, viewport: shot.viewport, scheme: shot.scheme, statusBefore: shot.status, statusAfter: other.status, ...r });
}
ws.close();
chrome.kill();

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
screenDiffs.sort((a, b) => (b.ratio ?? 1) - (a.ratio ?? 1));
const pct = (n) => `${(n * 100).toFixed(2)}%`;
const report = [
  `# Baseline comparison`,
  ``,
  `Before: \`${beforeDir}\` · After: \`${afterDir}\``,
  ``,
  `## Screens (sorted by changed pixels)`,
  ``,
  `| Route | Width | Theme | Status | Changed pixels | Height before → after | Changed rows |`,
  `|---|---|---|---|---|---|---|`,
  ...screenDiffs.map((d) => d.missing
    ? `| ${d.route} | ${d.viewport} | ${d.scheme} | missing | | | |`
    : `| ${d.route} | ${d.viewport} | ${d.scheme} | ${d.statusBefore}→${d.statusAfter} | ${pct(d.ratio)} | ${d.heightBefore} → ${d.heightAfter} | ${d.top < 0 ? "–" : `${d.top}–${d.bottom}`} |`),
  ``,
  `## Text differences (light theme)`,
  ``,
  ...(textDiffs.length ? textDiffs.flatMap((d) => [
    `### ${d.route} · ${d.viewport}`,
    ...d.removed.map((l) => `- − ${l}`),
    ...d.added.map((l) => `- + ${l}`),
    ``,
  ]) : ["None."]),
].join("\n");
writeFileSync(reportFile, report);

const changed = screenDiffs.filter((d) => !d.missing && d.ratio > 0.001).length;
console.log(`screens compared: ${screenDiffs.length}; with >0.1% changed pixels: ${changed}; text differences: ${textDiffs.length} route/width pairs`);
console.log(`report: ${reportFile}`);
