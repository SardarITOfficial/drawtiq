// Unit tests for lib/admin/heading.ts: node scripts/cms/tests/heading.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";

const out = join(mkdtempSync(join(tmpdir(), "heading-")), "heading.mjs");
writeFileSync(out, ts.transpileModule(readFileSync("lib/admin/heading.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
const h = await import(pathToFileURL(out).href);

// Every heading stored in the CMS snapshot must survive the round trip.
const dataDir = process.argv[2] || ".cms-phase0/after-live/data";
const headings = [];
const walk = (value, path) => {
  if (typeof value === "string" && /<(em|span|br)\b/i.test(value)) headings.push([path, value]);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
};
for (const table of ["page_sections", "homepage_sections", "about_sections", "blog_posts", "contact_settings", "services"]) {
  for (const row of JSON.parse(readFileSync(join(dataDir, `${table}.json`), "utf8"))) walk(row, `${table}:${row.section_key ?? row.slug ?? row.id}`);
}
let multiline = 0;
const failures = [];
for (const [path, value] of headings) {
  if (/<em|<span/i.test(value)) {
    if (!h.headingRoundTrips(value)) failures.push(`${path}: ${value}`);
  } else {
    multiline++;
    assert.equal(h.textToBreaks(h.breaksToText(value)), h.normalizeHeading(value), path);
  }
}

// Behaviour
assert.deepEqual(h.parseHeading('Make it <span class="headline-outline">meaningful.</span><br />Make it <em>move.</em>'), [
  { text: "Make it meaningful.", highlight: "meaningful.", style: "outline" },
  { text: "Make it move.", highlight: "move.", style: "italic" },
]);
assert.equal(h.serializeHeading([{ text: "Good to know.", highlight: "know.", style: "italic" }]), "Good to <em>know.</em>");
assert.equal(h.serializeHeading([{ text: "No match", highlight: "zzz", style: "italic" }]), "No match");
assert.equal(h.sanitizeHeadingMarkup('<script>x</script>Hi <b>there</b> <em>you</em>'), "xHi there <em>you</em>");
assert.equal(h.plainText("a < b > c"), "a  c"); // a tag-like span is dropped
assert.equal(h.plainText("5 < 6"), "5  6");
assert.equal(h.textToBreaks("Ideas\ninto impact"), "Ideas<br />into impact");

console.log(`headings checked: ${headings.length - multiline} emphasis + ${multiline} multi-line; failures: ${failures.length}`);
if (failures.length) { console.log(failures.join("\n")); process.exit(1); }
console.log("heading tests passed");
