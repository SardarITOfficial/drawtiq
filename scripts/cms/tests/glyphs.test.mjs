// Unit tests for the iPhone emoji fix and the gallery layout:
//   node scripts/cms/tests/glyphs.test.mjs
import { readFileSync, writeFileSync, mkdtempSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "glyphs-"));
let loaded = 0;
async function load(file, strip = []) {
  let src = readFileSync(file, "utf8");
  for (const pattern of strip) src = src.replace(pattern, "");
  const out = join(dir, `module-${++loaded}.mjs`);
  writeFileSync(out, ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.Preserve } }).outputText);
  return import(pathToFileURL(out).href);
}

const VS15 = "︎";
const g = await load("lib/content/glyphs.ts");
assert.equal(g.textGlyphString("Start a project ↗"), `Start a project ↗${VS15}`);
assert.equal(g.textGlyphString(`Already ↗${VS15}`), `Already ↗${VS15}`, "no double selector");
assert.equal(g.textGlyphString("✳ ✂ →"), `✳${VS15} ✂${VS15} →${VS15}`);
assert.equal(g.textGlyphString("Plain text, Aa & 2026"), "Plain text, Aa & 2026", "letters untouched");
assert.equal(g.textGlyphString("https://drawtiq.com/a?b=1"), "https://drawtiq.com/a?b=1", "links untouched");
assert.deepEqual(g.textGlyphs({ a: ["x ↗"], b: { c: "✳" }, n: 3, t: true, z: null }), { a: [`x ↗${VS15}`], b: { c: `✳${VS15}` }, n: 3, t: true, z: null });

// No emoji-capable symbol in the site code may be left without the selector.
const offenders = [];
function walk(path) {
  for (const name of readdirSync(path)) {
    const full = join(path, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(tsx?|css)$/.test(name)) {
      const text = readFileSync(full, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
      if (/[↗✳✂](?!︎)/.test(text)) offenders.push(full);
    }
  }
}
["app", "components", "lib", "styles"].forEach(walk);
assert.deepEqual(offenders, [], "symbols without the text selector: " + offenders.join(", "));

// Gallery layout: every count fills complete rows (a "half" always has a partner).
// Only the layout function is tested (the component itself needs React).
const source = readFileSync("components/case-gallery.tsx", "utf8");
const fn = source.slice(source.indexOf("export function gallerySpans"), source.indexOf("export function CaseGallery"));
writeFileSync(join(dir, "spans.ts"), fn);
const gallery = await load(join(dir, "spans.ts"));
for (let count = 1; count <= 40; count++) {
  const spans = gallery.gallerySpans(count);
  assert.equal(spans.length, count);
  let open = 0;
  for (const span of spans) {
    if (span === "wide") assert.equal(open, 0, `count ${count}: wide image after a single half`);
    else open = (open + 1) % 2;
  }
  assert.equal(open, 0, `count ${count}: last row has a lone half image`);
}
assert.deepEqual(gallery.gallerySpans(2), ["half", "half"]);
assert.deepEqual(gallery.gallerySpans(3), ["wide", "half", "half"]);
assert.deepEqual(gallery.gallerySpans(4), ["half", "half", "half", "half"]);
console.log("glyph and gallery tests passed");
