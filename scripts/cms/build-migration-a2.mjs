// Generates CMS Migration A2 (additive): moves the last built-in visual
// content into the database: project cover images, service hover previews
// and the case-study hero line ("lead"), then raises the marker to level 2.
//
//   node scripts/cms/build-migration-a2.mjs
//
// Writes supabase/migrations/20261108000200_cms_v2_media.sql and
// supabase/manual/20261108000200_cms_v2_media.{verify,rollback}.sql.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { evaluateIdentifier, sourceFile } from "./lib/defaults.mjs";

const NAME = "20261108000200_cms_v2_media";
const lit = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);

async function importTs(file, out) {
  const js = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  writeFileSync(out, js);
  return import(pathToFileURL(resolve(out)).href);
}
mkdirSync(".cms-phase0", { recursive: true });
const { fallbackProjects } = await importTs("lib/content/fallback-projects.ts", ".cms-phase0/.fallback-projects-a2.mjs");
const { fallbackServices } = await importTs("lib/content/fallback-services.ts", ".cms-phase0/.fallback-services-a2.mjs");

const lines = [];
const add = (note, statement) => lines.push(`-- ${note}\n${statement.trim()}\n`);

add("Case-study hero line, now editable per project (nullable; empty = the summary is used).",
  "alter table public.projects add column if not exists lead text;");

for (const project of fallbackProjects) {
  if (project.coverImage) {
    add(`${project.slug}: cover image shown today`,
      `update public.projects set cover_image_path = ${lit(project.coverImage)}\nwhere slug = ${lit(project.slug)} and coalesce(cover_image_path, '') = '';`);
  }
  if (project.lead && project.lead !== project.summary) {
    add(`${project.slug}: hero line shown today (only while the summary is still the built-in one)`,
      `update public.projects set lead = ${lit(project.lead)}\nwhere slug = ${lit(project.slug)} and coalesce(lead, '') = '' and summary = ${lit(project.summary)};`);
  }
}

for (const service of fallbackServices) {
  if (service.previewPath) {
    add(`${service.slug}: hover preview shown today`,
      `update public.services set preview_path = ${lit(service.previewPath)}\nwhere slug = ${lit(service.slug)} and coalesce(preview_path, '') = '';`);
  }
}

const formDefaults = evaluateIdentifier("APPLICATION_FORM_DEFAULTS", sourceFile(join(process.cwd(), "components/application-form.tsx")), 0);
const formJson = JSON.stringify(formDefaults).replace(/'/g, "''");
add("Job application form text (labels, placeholders, consent, messages) as shown today",
  `update public.page_sections
set content = jsonb_set(coalesce(content, '{}'::jsonb), '{form}', '${formJson}'::jsonb, true)
where page_key = 'careers-role' and section_key = 'apply' and coalesce(content, '{}'::jsonb) -> 'form' is null;`);

add("Raise the CMS v2 marker to level 2 (the site stops using built-in images and lines).",
  `update public.page_sections
set content = jsonb_set(coalesce(content, '{}'::jsonb), '{version}', '2'::jsonb, true)
where page_key = 'system' and section_key = 'cms-v2'
  and coalesce((content ->> 'version')::int, 1) < 2;`);

const header = `-- =============================================================================
-- Drawtiq CMS · Migration A2 · ${NAME}
-- Generated ${new Date().toISOString()} by scripts/cms/build-migration-a2.mjs
--
-- ADDITIVE ONLY, safe to re-run. Run after Migration A, in the SQL editor.
-- Fills project cover images, service hover previews and case-study hero
-- lines with what the site shows today, only where the database is empty.
-- Then raises the CMS v2 marker to level 2.
-- Afterwards run supabase/manual/${NAME}.verify.sql.
-- =============================================================================

begin;
`;
mkdirSync("supabase/manual", { recursive: true });
writeFileSync(`supabase/migrations/${NAME}.sql`, `${header}\n${lines.join("\n")}\ncommit;\n`);

const covers = fallbackProjects.filter((p) => p.coverImage);
const previews = fallbackServices.filter((s) => s.previewPath);
writeFileSync(`supabase/manual/${NAME}.verify.sql`, `-- Drawtiq CMS · Migration A2 · verification (READ-ONLY). Every row should show ok = true.
select 'marker level 2' as check, (select (content ->> 'version')::int >= 2 from public.page_sections where page_key = 'system' and section_key = 'cms-v2') as ok
union all select 'projects.lead column', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'projects' and column_name = 'lead')
union all select 'built-in projects have a cover image', not exists (select 1 from public.projects where slug in (${covers.map((p) => lit(p.slug)).join(", ")}) and coalesce(cover_image_path, '') = '')
union all select 'application form text stored', (select coalesce(content -> 'form' ->> 'submitLabel', '') <> '' from public.page_sections where page_key = 'careers-role' and section_key = 'apply')
union all select 'services have a hover preview', not exists (select 1 from public.services where slug in (${previews.map((s) => lit(s.slug)).join(", ")}) and coalesce(preview_path, '') = '');
`);
writeFileSync(`supabase/manual/${NAME}.rollback.sql`, `-- Drawtiq CMS · Migration A2 · rollback
-- STEP 1 (instant, no data change): back to level 1. The site again shows the
-- built-in cover images, previews and hero lines for empty fields.
update public.page_sections
set content = jsonb_set(content, '{version}', '1'::jsonb, true)
where page_key = 'system' and section_key = 'cms-v2';

-- STEP 2 (only with explicit approval): remove the lead column.
-- alter table public.projects drop column if exists lead;
`);
console.log(`Wrote supabase/migrations/${NAME}.sql (${lines.length} statements) and supabase/manual/${NAME}.{verify,rollback}.sql`);
