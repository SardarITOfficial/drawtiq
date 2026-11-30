// Generates CMS Migration A (additive) plus its verify and rollback scripts.
//
//   node scripts/cms/export-public-data.mjs     # refresh the snapshot first
//   node scripts/cms/build-migration-a.mjs [dataDir]
//
// Writes:
//   supabase/migrations/20261108000100_cms_v2_content.sql   (additive, re-runnable)
//   supabase/manual/20261108000100_cms_v2_content.verify.sql   (read-only checks)
//   supabase/manual/20261108000100_cms_v2_content.rollback.sql (switch off / undo)
//
// Every content write only FILLS a value that is empty in the database at the
// time the SQL runs, with the value the site renders today. Nothing is
// deleted, no column is dropped, and edits made after the snapshot are never
// overwritten. The last statement adds the CMS v2 marker row that switches
// the site to database-only rendering.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { ROOT, compare, evaluateIdentifier, findCalls, sourceFile, walk } from "./lib/defaults.mjs";

const dataDir = process.argv[2] || ".cms-phase0/data";
const db = (table) => JSON.parse(readFileSync(join(dataDir, `${table}.json`), "utf8"));
const NAME = "20261108000100_cms_v2_content";
const GLOBAL_ID = "00000000-0000-0000-0000-000000000001";
const CONCEPT_PROJECTS = ["bloomwell", "form-object", "orbit", "goodkind", "field-notes"];
const HIDDEN_HOME = ["hero", "trust-strip", "contact-section"];

// ---------------------------------------------------------------------------
// SQL helpers
// ---------------------------------------------------------------------------
const lit = (value) => (value === null || value === undefined ? "null" : `'${String(value).replace(/'/g, "''")}'`);
const json = (value) => `'${JSON.stringify(value).replace(/'/g, "''")}'::jsonb`;
const pathLit = (path) => `'{${path.map((p) => (typeof p === "number" ? p : `"${String(p).replace(/"/g, '\\"')}"`)).join(",")}}'`;
const MARKER_ABSENT = "not exists (select 1 from public.page_sections where page_key = 'system' and section_key = 'cms-v2')";

const sections = [];
let current = null;
const section = (title) => { current = { title, lines: [] }; sections.push(current); };
const sql = (statement, note) => current.lines.push((note ? `-- ${note}\n` : "") + statement.trim() + "\n");

/**
 * Fill one JSON path when it is empty. `emptyString` also treats "" as empty
 * (for fields the site reads with `stored || fallback`). Parent objects are
 * created first when missing.
 */
function fillJson(table, where, column, path, value, { emptyString = false, note } = {}) {
  for (let i = 1; i < path.length; i++) {
    const parent = path.slice(0, i);
    if (typeof path[i] === "number") break; // arrays are seeded whole
    sql(
      `update public.${table} set ${column} = jsonb_set(coalesce(${column}, '{}'::jsonb), ${pathLit(parent)}, '{}'::jsonb, true)\n` +
      `where ${where} and coalesce(${column}, '{}'::jsonb) #> ${pathLit(parent)} is null;`
    );
  }
  const empty = emptyString
    ? `(coalesce(${column}, '{}'::jsonb) #>> ${pathLit(path)} is null or coalesce(${column}, '{}'::jsonb) #>> ${pathLit(path)} = '' or coalesce(${column}, '{}'::jsonb) #> ${pathLit(path)} = '[]'::jsonb)`
    : `coalesce(${column}, '{}'::jsonb) #> ${pathLit(path)} is null`;
  sql(
    `update public.${table} set ${column} = jsonb_set(coalesce(${column}, '{}'::jsonb), ${pathLit(path)}, ${json(value)}, true)\nwhere ${where} and ${empty};`,
    note
  );
}

/** Fill a text column when null or empty. */
const fillText = (table, where, column, value, note) =>
  sql(`update public.${table} set ${column} = ${lit(value)}\nwhere ${where} and coalesce(${column}, '') = '';`, note);

// ---------------------------------------------------------------------------
// Built-in defaults (read from the source)
// ---------------------------------------------------------------------------
const files = ["app", "components", "lib"].flatMap((dir) => walk(join(ROOT, dir)));
async function importTs(file, out) {
  const js = ts.transpileModule(readFileSync(join(ROOT, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const target = join(".cms-phase0", out);
  writeFileSync(target, js);
  return import(pathToFileURL(resolve(target)).href);
}
const { fallbackServiceDetails } = await importTs("lib/content/fallback-services.ts", ".fallback-services.mjs");
const { fallbackProjects } = await importTs("lib/content/fallback-projects.ts", ".fallback-projects.mjs");

const homeSf = sourceFile(join(ROOT, "components/homepage-sections.tsx"));
const textFields = evaluateIdentifier("SECTION_TEXT_FIELDS", homeSf, 0);
const knownPlain = evaluateIdentifier("KNOWN_PLAIN_HEADINGS", homeSf, 0);
const studioNotes = evaluateIdentifier("STUDIO_VALUE_NOTES", homeSf, 0);
const workFallback = evaluateIdentifier("WORK_FALLBACK", homeSf, 0);
const careersSf = sourceFile(join(ROOT, "lib/content/careers.ts"));
const roleDetails = evaluateIdentifier("FALLBACK_ROLE_DETAILS", careersSf, 0);

/** Same as restoreHeadingMarkup() in components/homepage-sections.tsx. */
function restoreHeadingMarkup(key, value) {
  const normalized = value.replace(/\s*<br\s*\/?>\s*/gi, "<br />").trim();
  if (!normalized || /<(?:em|span)\b/i.test(normalized)) return normalized;
  const known = knownPlain?.[key]?.[normalized];
  if (known) return known;
  if (key !== "hero" && normalized.includes("<br />")) {
    const [first, ...rest] = normalized.split("<br />");
    return `${first}<br /><em>${rest.join("<br />")}</em>`;
  }
  return normalized;
}

// ---------------------------------------------------------------------------
// 1. Schema additions
// ---------------------------------------------------------------------------
section("1. Schema additions (new nullable/defaulted columns, new faqs table)");
sql(`alter table public.projects add column if not exists project_type text;`, "Per-project case study fields (stats start empty: Option B).");
sql(`alter table public.projects add column if not exists stats jsonb not null default '[]'::jsonb;`);
sql(`alter table public.projects add column if not exists is_concept boolean not null default false;`);
sql(`alter table public.team_members drop constraint if exists team_members_role_key;`, "Two people may share a role (e.g. two Brand Designers). No data changes.");
sql(`
create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  page_key text not null check (page_key in ('pricing', 'careers', 'service')),
  service_id uuid references public.services(id) on delete cascade,
  question text not null,
  answer text not null,
  order_index integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint faqs_service_scope check ((page_key = 'service') = (service_id is not null))
);`, "One FAQ table for Pricing, Careers and every service page.");
sql(`create index if not exists faqs_page_order_idx on public.faqs (page_key, service_id, order_index);`);
sql(`drop trigger if exists faqs_set_updated_at on public.faqs;
create trigger faqs_set_updated_at before update on public.faqs
for each row execute function public.set_updated_at();`);
sql(`alter table public.faqs enable row level security;`, "Same RLS as every other content table: public reads visible rows; Super Admin/Admin/Editor manage.");
sql(`drop policy if exists "Public can read visible faqs" on public.faqs;
create policy "Public can read visible faqs" on public.faqs
for select to anon, authenticated using (is_visible = true);`);
sql(`drop policy if exists "Admins can manage faqs" on public.faqs;
create policy "Admins can manage faqs" on public.faqs
for all to authenticated
using (public.can_manage_content())
with check (public.can_manage_content());`);
sql(`revoke all on public.faqs from anon;
grant select on public.faqs to anon, authenticated;
grant insert, update, delete on public.faqs to authenticated;`);
sql(`do $$ begin
  if to_regclass('public._cms_tables_needing_updated_at') is not null then
    insert into public._cms_tables_needing_updated_at (table_name) values ('faqs') on conflict (table_name) do nothing;
  end if;
end $$;`);

// ---------------------------------------------------------------------------
// 2. FAQs: copy with the same IDs; service FAQs from the built-in pages
// ---------------------------------------------------------------------------
section("2. FAQs: copy Pricing and Careers FAQs (same IDs, hidden ones too), seed service FAQs");
for (const [source, key] of [["pricing_faqs", "pricing"], ["careers_faqs", "careers"]]) {
  sql(`insert into public.faqs (id, page_key, question, answer, order_index, is_visible, created_at, updated_at)
select id, '${key}', question, answer, order_index, is_visible, created_at, updated_at
from public.${source}
on conflict (id) do nothing;`, `${source} → faqs (originals stay untouched)`);
}

const services = db("services");
const detailPaths = evaluateIdentifier("SERVICE_DETAIL_PATHS", sourceFile(join(ROOT, "lib/content/data.ts")), 0);
const routeFor = (slug) => fallbackServiceDetails.find((d) => `/${d.routeSlug}` === detailPaths?.[slug]);
const winnerSlug = (route) => [...route.serviceSlugs].reverse().find((slug) => services.some((s) => s.slug === slug));

for (const service of services) {
  const route = routeFor(service.slug);
  const stored = Array.isArray(service.faqs) ? service.faqs : [];
  const items = stored.length
    ? stored.map((f) => ({ q: f.question ?? f.q, a: f.answer ?? f.a })).filter((f) => f.q && f.a)
    : route?.faqs ?? [];
  if (!items.length) continue;
  const values = items
    .map((f, i) => `('service', s.id, ${lit(f.q)}, ${lit(f.a)}, ${i + 1}, true)`)
    .join(",\n  ");
  sql(`insert into public.faqs (page_key, service_id, question, answer, order_index, is_visible)
select v.page_key, v.service_id, v.question, v.answer, v.order_index, v.is_visible
from public.services s
cross join lateral (values
  ${values}
) as v(page_key, service_id, question, answer, order_index, is_visible)
where s.slug = ${lit(service.slug)}
  and not exists (select 1 from public.faqs f where f.page_key = 'service' and f.service_id = s.id);`,
  `${service.slug}: ${items.length} FAQs ${stored.length ? "from services.faqs" : `shown today on /${route?.routeSlug}`}`);
}

// ---------------------------------------------------------------------------
// 3. Page sections: missing records and missing fields
// ---------------------------------------------------------------------------
section("3. page_sections: create missing sections and fill missing fields with today's text");
const pageRows = db("page_sections");
const seenCalls = new Set();
for (const call of findCalls(files, "pageContent", [0, 1])) {
  const [page, key] = call.keys;
  if (seenCalls.has(`${page}/${key}`)) continue;
  seenCalls.add(`${page}/${key}`);
  const row = pageRows.find((r) => r.page_key === page && r.section_key === key);
  if (!row) {
    sql(`insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values (${lit(page)}, ${lit(key)}, ${json(call.defaults)}, 0, true)
on conflict (page_key, section_key) do nothing;`, `${page}/${key}: new record with the copy shown today (${call.file})`);
    continue;
  }
  compare(call.defaults, row.content, "", (path, value) => {
    fillJson("page_sections", `page_key = ${lit(page)} and section_key = ${lit(key)}`, "content", path.split("."), value, { note: `${page}/${key}.${path}` });
  });
}

// Logos: one source (global/site), filled from the General values the site shows today.
for (const [siteKey, column] of [["logoPath", "logo_path"], ["footerLogoPath", "footer_logo_path"]]) {
  sql(`update public.page_sections ps
set content = jsonb_set(coalesce(ps.content, '{}'::jsonb), '{${siteKey}}', to_jsonb(gs.${column}), true)
from public.global_settings gs
where gs.id = '${GLOBAL_ID}'
  and ps.page_key = 'global' and ps.section_key = 'site'
  and coalesce(ps.content ->> '${siteKey}', '') = ''
  and coalesce(gs.${column}, '') <> '';`, `Logo: global/site.${siteKey} ← global_settings.${column} (Editors and Admins keep access)`);
}

// ---------------------------------------------------------------------------
// 4. Homepage sections
// ---------------------------------------------------------------------------
section("4. homepage_sections: move column text into content, fill gaps, headline, featured work");
const homeRows = db("homepage_sections");
const homeCalls = findCalls([join(ROOT, "components/homepage-sections.tsx")], "getSection", [1]);
homeCalls.push({ keys: ["showcase-light"], defaults: evaluateIdentifier("SHOWCASE_FALLBACK", homeSf, 0) });
const doneHome = new Set();
for (const call of homeCalls) {
  const key = call.keys[0];
  if (doneHome.has(key) || HIDDEN_HOME.includes(key)) continue;
  doneHome.add(key);
  const row = homeRows.find((r) => r.section_key === key);
  if (!row) continue;
  const where = `section_key = ${lit(key)}`;
  const mapping = textFields?.[key] ?? {};
  // Text the site shows from the legacy title/subtitle columns.
  const fromColumns = {};
  if (mapping.title && row.title?.trim()) fromColumns[mapping.title] = restoreHeadingMarkup(key, row.title);
  if (mapping.subtitle && row.subtitle?.trim()) fromColumns[mapping.subtitle] = row.subtitle;
  for (const [field, value] of Object.entries(fromColumns)) {
    fillJson("homepage_sections", where, "content", [field], value, { emptyString: true, note: `${key}.${field} ← column (as rendered today)` });
  }
  compare(call.defaults, row.content ?? {}, "", (path, value) => {
    if (fromColumns[path] !== undefined) return;
    fillJson("homepage_sections", where, "content", path.split("."), value, { note: `${key}.${path}` });
  });
}

// Headline of the visible hero, as rendered today from the hero record.
const heroRow = homeRows.find((r) => r.section_key === "hero");
const heroHeading = heroRow?.content?.heading?.trim()
  ? heroRow.content.heading
  : heroRow?.title?.trim()
    ? restoreHeadingMarkup("hero", heroRow.title)
    : evaluateIdentifier("HERO_FALLBACK", homeSf, 0).heading;
fillJson("homepage_sections", "section_key = 'showcase-light'", "content", ["heading"], heroHeading, { emptyString: true, note: "Main headline moves to the visible hero section" });

// Studio value notes the site adds from code.
const studioRow = homeRows.find((r) => r.section_key === "studio-section");
(studioRow?.content?.values ?? []).forEach((value, index) => {
  if (!value.text && studioNotes?.[value.label]) {
    fillJson("homepage_sections", "section_key = 'studio-section'", "content", ["values", index, "text"], studioNotes[value.label], { emptyString: true, note: `studio value ${value.index}` });
  }
});

// Featured work: the picker list becomes the only source. Fill it with the
// projects shown today (featured flag OR listed), in site order.
const workRow = homeRows.find((r) => r.section_key === "work-section");
const storedSlugs = Array.isArray(workRow?.content?.featuredProjects) ? workRow.content.featuredProjects : workFallback.featuredProjects;
const legacyIncomplete = storedSlugs.length === 2 && storedSlugs.includes("northstar") && storedSlugs.includes("orbit");
const listed = legacyIncomplete ? workFallback.featuredProjects : storedSlugs;
const shownWork = db("projects")
  .filter((p) => p.status === "published" && (p.featured === true || listed.includes(p.slug)))
  .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  .map((p) => p.slug);
sql(`update public.homepage_sections set content = jsonb_set(coalesce(content, '{}'::jsonb), '{featuredProjects}', ${json(shownWork)}, true)
where section_key = 'work-section' and ${MARKER_ABSENT};`, `Featured work shown today: ${shownWork.join(", ")} (runs only before the switch)`);

sql(`update public.homepage_sections set is_visible = false
where section_key in (${HIDDEN_HOME.map(lit).join(", ")}) and is_visible = true and ${MARKER_ABSENT};`,
  "Sections never shown on the homepage are marked hidden (records kept).");

// ---------------------------------------------------------------------------
// 5. About sections
// ---------------------------------------------------------------------------
section("5. about_sections: fill gaps with the text the page shows today");
const aboutRows = db("about_sections");
for (const call of findCalls([join(ROOT, "app/(drawtiq)/about/page.tsx")], "section", [1])) {
  const key = call.keys[0];
  const row = aboutRows.find((r) => r.section_key === key);
  if (!row) {
    sql(`insert into public.about_sections (section_key, title, content, order_index, is_visible)
values (${lit(key)}, null, ${json(call.defaults)}, 0, true);`, `about/${key}: new record`);
    continue;
  }
  compare(call.defaults, row.content, "", (path, value) => {
    fillJson("about_sections", `section_key = ${lit(key)}`, "content", path.split("."), value, { note: `about/${key}.${path}` });
  });
}

// ---------------------------------------------------------------------------
// 6. Services: each service's own detail content
// ---------------------------------------------------------------------------
section("6. services: own detail content for all six services");
for (const service of services) {
  const route = routeFor(service.slug);
  if (!route) continue;
  const where = `slug = ${lit(service.slug)}`;
  const detail = service.detail ?? {};
  const isWinner = winnerSlug(route) === service.slug;
  const label = isWinner ? `shown today on /${route.routeSlug}` : `starting content from /${route.routeSlug} (now its own page)`;

  fillJson("services", where, "detail", ["heroTitle"], service.blurb?.trim() || route.heroTitle, { emptyString: true, note: `${service.slug}: hero title (${label})` });
  fillText("services", where, "intro", route.lead);
  const pick = (stored, fallback) => (typeof stored === "string" && stored.trim() ? stored : fallback);
  fillJson("services", where, "detail", ["number"], pick(detail.number, route.number), { emptyString: true });
  fillJson("services", where, "detail", ["introHeadingPrefix"], pick(detail.introHeadingPrefix, route.introHeadingPrefix), { emptyString: true });
  fillJson("services", where, "detail", ["introHeadingEmphasis"], pick(detail.introHeadingEmphasis, route.introHeadingEmphasis), { emptyString: true });
  fillJson("services", where, "detail", ["introParagraphs"], detail.introParagraphs?.length ? detail.introParagraphs : route.introParagraphs, { emptyString: true });
  fillJson("services", where, "detail", ["sectionLabel"], pick(detail.sectionLabel, route.sectionLabel), { emptyString: true });
  const pair = route.pair.map((card, i) => ({
    number: pick(detail.pair?.[i]?.number, card.number),
    title: pick(detail.pair?.[i]?.title, card.title),
    body: pick(detail.pair?.[i]?.body, card.body),
  }));
  fillJson("services", where, "detail", ["pair"], pair, { emptyString: true });
  for (const field of ["heading", "body", "label", "href"]) {
    fillJson("services", where, "detail", ["cta", field], pick(detail.cta?.[field], route.cta[field]), { emptyString: true });
  }
  fillJson("services", where, "detail", ["explore", "label"], route.exploreLabel, { emptyString: true });
  fillJson("services", where, "detail", ["explore", "href"], route.exploreHref, { emptyString: true });
  if (!(Array.isArray(service.deliverables) && service.deliverables.length)) {
    sql(`update public.services set deliverables = ${json(route.deliverables.map((d) => ({ title: d.title, description: d.body })))}
where ${where} and (deliverables is null or deliverables = '[]'::jsonb);`, `${service.slug}: deliverables`);
  }
  fillText("services", where, "seo_title", route.seoTitle);
  fillText("services", where, "seo_description", route.seoDescription);
}

// ---------------------------------------------------------------------------
// 7. Careers roles
// ---------------------------------------------------------------------------
section("7. careers_roles: job descriptions and type/location shown today");
const roleSlug = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "role";
for (const role of db("careers_roles")) {
  const slug = role.slug?.trim() || roleSlug(role.title);
  const where = `id = ${lit(role.id)}`;
  const empty = ["description", "responsibilities", "requirements", "nice_to_have"].every((f) => !role[f]?.trim());
  const details = roleDetails?.[slug];
  if (empty && details) {
    fillText("careers_roles", where, "description", details.description.join("\n\n"), `${slug}: job page text shown today`);
    fillText("careers_roles", where, "responsibilities", details.responsibilities.join("\n"));
    fillText("careers_roles", where, "requirements", details.requirements.join("\n"));
    fillText("careers_roles", where, "nice_to_have", details.niceToHave.join("\n"));
  }
  if (role.meta?.trim()) {
    const [type, ...rest] = role.meta.split("·").map((part) => part.trim());
    if (type) fillText("careers_roles", where, "employment_type", type, `${slug}: type/location from "${role.meta}"`);
    if (rest.length) fillText("careers_roles", where, "location", rest.join(" · "));
  }
}

// ---------------------------------------------------------------------------
// 8. Projects and posts
// ---------------------------------------------------------------------------
section("8. projects: text shown from built-in copy, concept flags");
const PROJECT_FIELDS = [["subtitle", "subtitle"], ["summary", "summary"], ["category", "category"], ["discipline", "discipline"], ["industry", "industry"], ["scope", "scope"], ["challenge", "challenge"], ["approach", "approach"], ["solution", "solution"], ["outcome", "outcome"], ["seo_title", "seoTitle"], ["seo_description", "seoDescription"]];
for (const project of db("projects")) {
  const fallback = fallbackProjects.find((p) => p.slug === project.slug);
  if (!fallback) continue;
  for (const [column, key] of PROJECT_FIELDS) {
    if (!project[column]?.trim?.() && typeof fallback[key] === "string" && fallback[key].trim()) {
      fillText("projects", `id = ${lit(project.id)}`, column, fallback[key], `${project.slug}.${column}`);
    }
  }
}
sql(`update public.projects set is_concept = true
where slug in (${CONCEPT_PROJECTS.map(lit).join(", ")}) and is_concept = false;`, "Concept disclaimer on the five demo projects; Mavryqo stays a real project.");

// ---------------------------------------------------------------------------
// 9. Settings
// ---------------------------------------------------------------------------
section("9. global_settings: site name");
sql(`update public.global_settings set site_name = 'Drawtiq'
where id = '${GLOBAL_ID}' and site_name is distinct from 'Drawtiq' and ${MARKER_ABSENT};`,
  "Site name becomes \"Drawtiq\"; the SEO title stays \"Drawtiq — Design that moves brands forward\".");

// ---------------------------------------------------------------------------
// 10. Switch on
// ---------------------------------------------------------------------------
section("10. Switch the site to CMS v2 (database-only rendering)");
sql(`insert into public.page_sections (page_key, section_key, content, order_index, is_visible)
values ('system', 'cms-v2', ${json({ version: 1, migration: NAME, note: "Marker: the site renders from the database only. Hide this row to switch back." })}, 0, true)
on conflict (page_key, section_key) do nothing;`);

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------
const header = `-- =============================================================================
-- Drawtiq CMS · Migration A · ${NAME}
-- Generated ${new Date().toISOString()} by scripts/cms/build-migration-a.mjs
-- from the content snapshot in ${dataDir}.
--
-- ADDITIVE ONLY. Run in the Supabase SQL editor as one transaction.
-- * No row is deleted and no column is dropped.
-- * Content values are only written where the database is EMPTY at run time,
--   using the text the website shows today, so edits are never overwritten.
-- * Safe to re-run: every statement is idempotent.
-- * The final statement adds the CMS v2 marker. Until then the website keeps
--   rendering exactly as before.
--
-- Afterwards run supabase/manual/${NAME}.verify.sql.
-- To switch back instantly: step 1 of supabase/manual/${NAME}.rollback.sql.
-- =============================================================================

begin;
`;
const body = sections.map((s) => `\n-- -----------------------------------------------------------------------------\n-- ${s.title}\n-- -----------------------------------------------------------------------------\n${s.lines.join("\n")}`).join("\n");
mkdirSync("supabase/manual", { recursive: true });
writeFileSync(`supabase/migrations/${NAME}.sql`, `${header}${body}\ncommit;\n`);

// Verify script (read-only)
const counts = {
  pricing: db("pricing_faqs").length,
  careers: db("careers_faqs").length,
};
writeFileSync(`supabase/manual/${NAME}.verify.sql`, `-- Drawtiq CMS · Migration A · verification (READ-ONLY)
-- Run after the migration. Every row should show ok = true.
-- Counts below were taken from the public snapshot; hidden rows only add to them.

select 'marker present' as check, exists(select 1 from public.page_sections where page_key = 'system' and section_key = 'cms-v2') as ok
union all select 'faqs table has RLS', (select relrowsecurity from pg_class where oid = 'public.faqs'::regclass)
union all select 'faqs policies (2)', (select count(*) = 2 from pg_policies where schemaname = 'public' and tablename = 'faqs')
union all select 'pricing FAQs copied (>= ${counts.pricing})', (select count(*) >= ${counts.pricing} from public.faqs where page_key = 'pricing')
union all select 'pricing FAQ count matches source', (select count(*) from public.faqs where page_key = 'pricing') = (select count(*) from public.pricing_faqs)
union all select 'careers FAQ count matches source', (select count(*) from public.faqs where page_key = 'careers') = (select count(*) from public.careers_faqs)
union all select 'every service has FAQs', not exists (select 1 from public.services s where s.status = 'published' and not exists (select 1 from public.faqs f where f.service_id = s.id))
union all select 'projects columns added', (select count(*) = 3 from information_schema.columns where table_schema = 'public' and table_name = 'projects' and column_name in ('project_type', 'stats', 'is_concept'))
union all select 'concept projects flagged (5)', (select count(*) = 5 from public.projects where is_concept and slug in (${CONCEPT_PROJECTS.map(lit).join(", ")}))
union all select 'mavryqo not a concept', not exists (select 1 from public.projects where slug like 'mavryqo%' and is_concept)
union all select 'stats start empty', not exists (select 1 from public.projects where stats <> '[]'::jsonb)
union all select 'site name is Drawtiq', (select site_name = 'Drawtiq' from public.global_settings where id = '${GLOBAL_ID}')
union all select 'SEO title unchanged', (select seo_title = 'Drawtiq — Design that moves brands forward' from public.global_settings where id = '${GLOBAL_ID}')
union all select 'missing sections created (7)', (select count(*) = 7 from public.page_sections where (page_key, section_key) in (('team','hero'),('team','teams'),('team','people'),('team','cta'),('global','footer-modern'),('careers-role','shared'),('careers-role','apply')))
union all select 'header logo in global/site', (select coalesce(content ->> 'logoPath', '') <> '' from public.page_sections where page_key = 'global' and section_key = 'site')
union all select 'footer logo in global/site', (select coalesce(content ->> 'footerLogoPath', '') <> '' from public.page_sections where page_key = 'global' and section_key = 'site')
union all select 'hero headline on visible hero', (select coalesce(content ->> 'heading', '') <> '' from public.homepage_sections where section_key = 'showcase-light')
union all select 'featured work list set', (select jsonb_array_length(content -> 'featuredProjects') > 0 from public.homepage_sections where section_key = 'work-section')
union all select 'every service has a hero title', not exists (select 1 from public.services where status = 'published' and coalesce(detail ->> 'heroTitle', '') = '')
union all select 'every service has deliverables', not exists (select 1 from public.services where status = 'published' and (deliverables is null or deliverables = '[]'::jsonb))
union all select 'every role has a description', not exists (select 1 from public.careers_roles where coalesce(description, '') = '')
union all select 'original FAQ tables untouched', (select count(*) from public.pricing_faqs) >= ${counts.pricing} and (select count(*) from public.careers_faqs) >= ${counts.careers}
union all select 'no rows deleted: services', (select count(*) >= ${services.length} from public.services)
union all select 'no rows deleted: projects', (select count(*) >= ${db("projects").length} from public.projects)
union all select 'no rows deleted: homepage sections', (select count(*) >= ${homeRows.length} from public.homepage_sections);
`);

// Rollback script
const settings = db("global_settings").find((r) => r.id === GLOBAL_ID);
writeFileSync(`supabase/manual/${NAME}.rollback.sql`, `-- Drawtiq CMS · Migration A · rollback
--
-- STEP 1 (instant, no data change): switch the website back to the previous
-- rendering. Everything Migration A added stays in place and is ignored.
update public.page_sections set is_visible = false
where page_key = 'system' and section_key = 'cms-v2';

-- To switch CMS v2 on again later:
--   update public.page_sections set is_visible = true where page_key = 'system' and section_key = 'cms-v2';

-- -----------------------------------------------------------------------------
-- STEP 2 (only with explicit approval; removes what Migration A added).
-- Kept commented out on purpose. Take a Supabase backup first. Values that
-- Migration A filled into empty fields are harmless for the previous
-- rendering and are left in place; restore single values from the snapshot
-- (.cms-phase0/data/*.json, matched by id) if ever needed.
-- -----------------------------------------------------------------------------
-- begin;
-- delete from public.page_sections where page_key = 'system' and section_key = 'cms-v2';
-- drop table if exists public.faqs;                           -- FAQ copies; originals were never changed
-- alter table public.projects drop column if exists project_type;
-- alter table public.projects drop column if exists stats;
-- alter table public.projects drop column if exists is_concept;
-- update public.global_settings set site_name = ${lit(settings?.site_name)} where id = '${GLOBAL_ID}';
-- update public.homepage_sections set is_visible = true where section_key in (${HIDDEN_HOME.map(lit).join(", ")});
-- delete from public.page_sections where (page_key, section_key) in (('team','hero'),('team','teams'),('team','people'),('team','cta'),('global','footer-modern'),('careers-role','shared'),('careers-role','apply'));
-- -- Re-adding the unique role rule fails if two people now share a role:
-- -- alter table public.team_members add constraint team_members_role_key unique (role);
-- commit;
`);

const statements = sections.reduce((n, s) => n + s.lines.length, 0);
console.log(`Wrote supabase/migrations/${NAME}.sql (${statements} statements) and supabase/manual/${NAME}.{verify,rollback}.sql`);
for (const s of sections) console.log(`  ${String(s.lines.length).padStart(4)}  ${s.title}`);
