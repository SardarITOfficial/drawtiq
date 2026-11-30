// Phase 0: read-only export of every CMS row the public (anon) role can read.
//
//   node scripts/cms/export-public-data.mjs [outDir]
//
// Writes one JSON file per table plus manifest.json with row counts and
// SHA-256 checksums, so later migrations can be checked against this state.
// Hidden rows, drafts, inquiries and admin tables are NOT readable with the
// public key: take a full Supabase backup as well.

import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { publicEnv, readAll } from "./lib/public-env.mjs";

const TABLES = [
  "global_settings", "nav_items", "footer_links", "footer_social",
  "homepage_sections", "page_sections", "about_sections", "about_values",
  "services", "projects", "blog_posts", "testimonials", "team_members",
  "careers_roles", "careers_perks", "careers_process", "careers_faqs",
  "pricing_plans", "pricing_plan_features", "pricing_addons", "pricing_faqs",
  "pricing_included_features", "pricing_engagement_models",
  "contact_settings", "contact_form_fields",
];

const outDir = process.argv[2] || ".cms-phase0/data";
mkdirSync(outDir, { recursive: true });

const env = await publicEnv();
const manifest = {
  exportedAt: new Date().toISOString(),
  source: env.url.replace(/^https:\/\/([a-z0-9]{6}).*/, "https://$1…supabase.co"),
  scope: "anon role: visible/published rows only",
  tables: {},
};

for (const table of TABLES) {
  const rows = await readAll(env, table, "select=*&order=id");
  const json = JSON.stringify(rows, null, 2);
  writeFileSync(join(outDir, `${table}.json`), json + "\n");
  manifest.tables[table] = {
    rows: rows.length,
    ids: rows.map((row) => row.id),
    sha256: createHash("sha256").update(json).digest("hex"),
  };
  console.log(`${table.padEnd(28)} ${String(rows.length).padStart(4)} rows`);
}

writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`\nWrote ${TABLES.length} tables to ${outDir}`);
