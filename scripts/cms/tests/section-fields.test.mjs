// Section editor safety test: node scripts/cms/tests/section-fields.test.mjs [dataDir]
// For every workspace section, saving the form unchanged must store exactly
// the same content, and every stored key must be either editable or hidden on purpose.
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "sections-"));
const compile = (src, out) => writeFileSync(join(dir, out), ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText.replace('from "./heading"', 'from "./heading.mjs"').replace('from "@/lib/content/not-found-defaults"', 'from "./not-found-defaults.mjs"').replace('from "@/lib/content/legal-defaults"', 'from "./legal-defaults.mjs"'));
compile("lib/admin/heading.ts", "heading.mjs");
compile("lib/content/not-found-defaults.ts", "not-found-defaults.mjs");
compile("lib/content/legal-defaults.ts", "legal-defaults.mjs");
compile("lib/admin/section-fields.ts", "section-fields.mjs");
const { PAGE_SECTIONS, fieldsForSection, applySectionFields } = await import(pathToFileURL(join(dir, "section-fields.mjs")).href);

const dataDir = process.argv[2] || ".cms-phase0/after-live/data";
const load = (t) => JSON.parse(readFileSync(join(dataDir, `${t}.json`), "utf8"));
const tables = { homepage_sections: load("homepage_sections"), page_sections: load("page_sections"), about_sections: load("about_sections") };
const slugs = { projects: load("projects").map((p) => p.slug), posts: load("blog_posts").map((p) => p.slug) };
const norm = (v) => JSON.parse(JSON.stringify(v).replace(/\r\n/g, "\n"));

let checked = 0, missing = [];
const describe = (fields, indent = "    ") => fields.map((f) => `${indent}${f.label} [${f.kind}]` + (f.fields ? "\n" + describe(f.fields.map((x) => ({ ...x, kind: x.kind })), indent + "  ") : "")).join("\n");
for (const [page, defs] of Object.entries(PAGE_SECTIONS)) {
  for (const def of defs) {
    // A section not created yet is checked with the content "Set up" would create.
    const row = tables[def.table].find((r) => r.section_key === def.key && (def.table !== "page_sections" || r.page_key === def.pageKey))
      ?? (def.defaults ? { content: structuredClone(def.defaults) } : null);
    if (!row) { missing.push(`${page}: ${def.title}`); continue; }
    const stored = row.content ?? {};
    const fields = fieldsForSection(def, stored);
    const { value, errors } = applySectionFields(fields, stored, structuredClone(stored), slugs);
    assert.deepEqual(errors, {}, `${page}/${def.key} errors ${JSON.stringify(errors)}`);
    // Saving drops references to projects/posts that are no longer published; nothing else may change.
    const expected = { ...(def.ensure ?? {}), ...structuredClone(stored) };
    for (const field of fields) {
      if ((field.kind === "projects" || field.kind === "posts") && Array.isArray(expected[field.key])) {
        expected[field.key] = expected[field.key].filter((slug) => slugs[field.kind].includes(slug));
      }
    }
    assert.deepEqual(norm(value), norm(expected), `${page}/${def.key}: unchanged save altered content`);
    const shown = new Set(fields.map((f) => f.key));
    const unaccounted = Object.keys(stored).filter((k) => !shown.has(k) && !(def.hide ?? []).includes(k));
    assert.deepEqual(unaccounted, [], `${page}/${def.key}: stored keys with no field: ${unaccounted}`);
    checked++;
    if (process.env.SHOW) console.log(`${page} · ${def.title}\n${describe(fields)}`);
  }
}
console.log(`sections checked: ${checked}; not in data: ${missing.length ? missing.join(", ") : "none"}`);
console.log("section field tests passed");
