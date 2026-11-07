// Phase 0: fallback inventory (read-only).
//
//   node scripts/cms/export-public-data.mjs      # first: refresh the data export
//   node scripts/cms/fallback-inventory.mjs [dataDir] [outDir]
//
// Lists every value the public site currently renders from built-in code
// instead of the database. Defaults are read straight from the source with the
// TypeScript parser; the comparison follows each renderer's real merge rules.
// Phase 2 seeds exactly the "seed" entries so that switching rendering to
// database-only changes nothing visible.

import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = process.cwd();
const dataDir = process.argv[2] || ".cms-phase0/data";
const outDir = process.argv[3] || ".cms-phase0/inventory";
mkdirSync(outDir, { recursive: true });

const db = (table) => JSON.parse(readFileSync(join(dataDir, `${table}.json`), "utf8"));
const rel = (file) => relative(ROOT, file).replace(/\\/g, "/");

// ---------------------------------------------------------------------------
// Static evaluation of literal defaults in the source
// ---------------------------------------------------------------------------

const DYNAMIC = (text) => ({ __dynamic: text.slice(0, 80) });
const isDynamic = (value) => value && typeof value === "object" && "__dynamic" in value;
const sourceCache = new Map();

function sourceFile(file) {
  if (!sourceCache.has(file)) {
    const text = readFileSync(file, "utf8");
    sourceCache.set(file, ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  }
  return sourceCache.get(file);
}

function resolveModule(fromFile, spec) {
  const base = spec.startsWith("@/") ? join(ROOT, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(fromFile), spec) : null;
  if (!base) return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")]) {
    try { if (statSync(candidate).isFile()) return candidate; } catch {}
  }
  return null;
}

/** Finds `const name = …` anywhere in the file, or follows a named import. */
function findInitializer(sf, name) {
  let found = null;
  const visit = (node) => {
    if (found) return;
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name && node.initializer) {
      found = { sf, node: node.initializer };
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  if (found) return found;

  for (const statement of sf.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause?.namedBindings) continue;
    const bindings = statement.importClause.namedBindings;
    if (!ts.isNamedImports(bindings)) continue;
    const element = bindings.elements.find((el) => el.name.text === name);
    if (!element) continue;
    const target = resolveModule(sf.fileName, statement.moduleSpecifier.text);
    if (!target) return null;
    return findInitializer(sourceFile(target), element.propertyName?.text ?? name);
  }
  return null;
}

function evaluate(node, sf, depth = 0) {
  if (depth > 25) return DYNAMIC("<too deep>");
  while (ts.isAsExpression(node) || ts.isParenthesizedExpression(node) || ts.isSatisfiesExpression?.(node) || ts.isTypeAssertionExpression?.(node)) node = node.expression;

  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.flatMap((el) => {
      if (ts.isSpreadElement(el)) { const v = evaluate(el.expression, sf, depth + 1); return Array.isArray(v) ? v : [v]; }
      return [evaluate(el, sf, depth + 1)];
    });
  }
  if (ts.isObjectLiteralExpression(node)) {
    const out = {};
    for (const prop of node.properties) {
      if (ts.isPropertyAssignment(prop)) {
        const key = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) || ts.isNumericLiteral(prop.name) ? prop.name.text : prop.name.getText(sf);
        out[key] = evaluate(prop.initializer, sf, depth + 1);
      } else if (ts.isShorthandPropertyAssignment(prop)) {
        out[prop.name.text] = evaluateIdentifier(prop.name.text, sf, depth);
      } else if (ts.isSpreadAssignment(prop)) {
        const v = evaluate(prop.expression, sf, depth + 1);
        if (v && typeof v === "object" && !isDynamic(v)) Object.assign(out, v);
      }
    }
    return out;
  }
  if (ts.isIdentifier(node)) return evaluateIdentifier(node.text, sf, depth);
  if (ts.isPropertyAccessExpression(node)) {
    const target = evaluate(node.expression, sf, depth + 1);
    return target && typeof target === "object" && !isDynamic(target) ? target[node.name.text] : DYNAMIC(node.getText(sf));
  }
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) return -Number(node.operand.text);
  return DYNAMIC(node.getText(sf));
}

function evaluateIdentifier(name, sf, depth) {
  if (name === "undefined") return undefined;
  const found = findInitializer(sf, name);
  return found ? evaluate(found.node, found.sf, depth + 1) : DYNAMIC(name);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules" || name.startsWith(".")) return [];
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/** Every call to `fnName("literal", "literal", defaults)` (or with a non-literal first arg for getSection/section). */
function findCalls(files, fnName, keyArgIndexes) {
  const calls = [];
  for (const file of files) {
    const sf = sourceFile(file);
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === fnName) {
        const keys = keyArgIndexes.map((i) => node.arguments[i]);
        const defaultsNode = node.arguments[keyArgIndexes.at(-1) + 1];
        if (keys.every((k) => k && (ts.isStringLiteral(k) || ts.isNoSubstitutionTemplateLiteral(k))) && defaultsNode) {
          calls.push({ file: rel(file), keys: keys.map((k) => k.text), defaults: evaluate(defaultsNode, sf) });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return calls;
}

// ---------------------------------------------------------------------------
// Merge-rule comparison
// ---------------------------------------------------------------------------

const entries = [];
const add = (entry) => entries.push(entry);
const short = (value) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > 140 ? `${text.slice(0, 137)}…` : text;
};

/**
 * Walks a default value against the stored value using a renderer's merge
 * rule and reports every path where the default is what visitors see.
 *  - "deep"     pageContent/About: arrays replaced, objects deep-merged, `??`.
 *  - "homepage" getSection: same, but only keys present in the defaults survive.
 */
function compare(base, stored, path, report) {
  if (isDynamic(base)) {
    if (stored === undefined || stored === null) report(path, `(computed in code: ${base.__dynamic})`, "missing-field");
    return;
  }
  if (Array.isArray(base)) {
    if (!Array.isArray(stored)) report(path, base, stored === undefined || stored === null ? "missing-field" : "invalid-type");
    return;
  }
  if (base && typeof base === "object") {
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
      if (stored === undefined || stored === null) report(path, base, "missing-field");
      else report(path, base, "invalid-type");
      return;
    }
    for (const key of Object.keys(base)) compare(base[key], stored[key], path ? `${path}.${key}` : key, report);
    return;
  }
  if (stored === undefined || stored === null) report(path, base, "missing-field");
}

function extraKeys(base, stored, path = "") {
  if (!stored || typeof stored !== "object" || Array.isArray(stored) || !base || typeof base !== "object" || Array.isArray(base)) return [];
  return Object.keys(stored).flatMap((key) =>
    key in base ? extraKeys(base[key], stored[key], path ? `${path}.${key}` : key) : [path ? `${path}.${key}` : key]
  );
}

const files = ["app", "components", "lib"].flatMap((dir) => walk(join(ROOT, dir)));

// 1. page_sections via pageContent(page, section, defaults)
const pageSections = db("page_sections");
for (const call of findCalls(files, "pageContent", [0, 1])) {
  const [page, section] = call.keys;
  const row = pageSections.find((r) => r.page_key === page && r.section_key === section);
  const where = { table: "page_sections", page, section, file: call.file };
  if (!row) {
    add({ ...where, path: "(whole section)", value: short(call.defaults), reason: "missing-row", action: "seed" });
    continue;
  }
  compare(call.defaults, row.content, "", (path, value, reason) =>
    add({ ...where, path, value: short(value), reason, action: "seed" })
  );
}

// 2. Homepage sections via getSection(sections, key, defaults)
const homepageFile = join(ROOT, "components/homepage-sections.tsx");
const homeSf = sourceFile(homepageFile);
const homeRows = db("homepage_sections");
const textFields = evaluateIdentifier("SECTION_TEXT_FIELDS", homeSf, 0);
const hidden = new Set(["hero", "trust-strip", "contact-section"]);
const homeCalls = findCalls([homepageFile], "getSection", [1]);
homeCalls.push({ file: rel(homepageFile), keys: ["showcase-light"], defaults: evaluateIdentifier("SHOWCASE_FALLBACK", homeSf, 0) });
const seenHome = new Set();
for (const call of homeCalls) {
  const key = call.keys[0];
  if (seenHome.has(key)) continue;
  seenHome.add(key);
  const row = homeRows.find((r) => r.section_key === key);
  const rendered = key === "hero" ? "heading only (used as the main h1)" : hidden.has(key) ? "not rendered (hidden in code)" : "rendered";
  const where = { table: "homepage_sections", page: "homepage", section: key, file: call.file, rendered };
  if (!row) {
    add({ ...where, path: "(whole section)", value: short(call.defaults), reason: "missing-row", action: hidden.has(key) ? "none" : "seed" });
    continue;
  }
  const content = { ...(row.content ?? {}) };
  const mapping = textFields?.[key] ?? {};
  if (mapping.title && row.title?.trim()) content[mapping.title] = row.title;
  if (mapping.subtitle && row.subtitle?.trim()) content[mapping.subtitle] = row.subtitle;
  compare(call.defaults, content, "", (path, value, reason) => {
    if (key === "hero" && path !== "heading") return;
    add({ ...where, path, value: short(value), reason, action: hidden.has(key) && key !== "hero" ? "none" : "seed" });
  });
  for (const path of extraKeys(call.defaults, row.content ?? {})) {
    add({ ...where, path, value: short(path.split(".").reduce((o, k) => o?.[k], row.content)), reason: "stored-but-ignored", action: "retire" });
  }
  for (const [column, field] of Object.entries(mapping)) {
    if (row[column]?.trim()) add({ ...where, path: `${column} column → content.${field}`, value: short(row[column]), reason: "stored-in-column", action: "move-into-content" });
  }
}

// Studio value notes used when a value has no `text`.
const studioNotes = evaluateIdentifier("STUDIO_VALUE_NOTES", homeSf, 0);
const studioValues = homeRows.find((r) => r.section_key === "studio-section")?.content?.values ?? evaluateIdentifier("STUDIO_FALLBACK", homeSf, 0).values;
for (const value of studioValues) {
  if (!value.text && studioNotes[value.label]) {
    add({ table: "homepage_sections", page: "homepage", section: "studio-section", file: rel(homepageFile), rendered: "rendered", path: `values[${value.index}].text`, value: short(studioNotes[value.label]), reason: "code-note", action: "seed" });
  }
}

// 3. About sections via section(sections, key, defaults)
const aboutFile = join(ROOT, "app/(drawtiq)/about/page.tsx");
const aboutRows = db("about_sections");
for (const call of findCalls([aboutFile], "section", [1])) {
  const key = call.keys[0];
  const row = aboutRows.find((r) => r.section_key === key);
  const where = { table: "about_sections", page: "about", section: key, file: call.file, rendered: "rendered" };
  if (!row) { add({ ...where, path: "(whole section)", value: short(call.defaults), reason: "missing-row", action: "seed" }); continue; }
  compare(call.defaults, row.content, "", (path, value, reason) => add({ ...where, path, value: short(value), reason, action: "seed" }));
  for (const path of extraKeys(call.defaults, row.content ?? {})) {
    add({ ...where, path, value: short(path.split(".").reduce((o, k) => o?.[k], row.content)), reason: "stored-but-ignored", action: "map-to-read-key" });
  }
  if (row.title?.trim()) add({ ...where, path: "title column (page reads content.heading)", value: short(row.title), reason: "stored-in-column", action: "move-into-content" });
}
if (!db("about_values").length) add({ table: "about_values", page: "about", section: "values", path: "(all rows)", value: "fallbackValues", reason: "empty-table", action: "seed" });

// 4. `settings?.field || default` and `cms?.field || default` patterns
const SETTINGS_SOURCES = {
  "app/(drawtiq)/contact/page.tsx": { cms: "contact_settings" },
  "components/footer-modern.tsx": { settings: "global_settings" },
  "app/(drawtiq)/layout.tsx": { settings: "global_settings" },
  "components/json-ld.tsx": { settings: "global_settings" },
  "app/(drawtiq)/careers/page.tsx": { settings: "global_settings" },
  "app/(drawtiq)/careers/[slug]/page.tsx": { settings: "global_settings" },
  "app/(drawtiq)/page.tsx": { settings: "global_settings" },
  "app/layout.tsx": { settings: "global_settings" },
};
const canonical = {
  global_settings: db("global_settings").find((r) => r.id === "00000000-0000-0000-0000-000000000001"),
  contact_settings: db("contact_settings")[0],
};
for (const [file, vars] of Object.entries(SETTINGS_SOURCES)) {
  const sf = sourceFile(join(ROOT, file));
  const visit = (node) => {
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) {
      const left = node.left;
      if ((ts.isPropertyAccessExpression(left) || ts.isPropertyAccessChain?.(left)) && ts.isIdentifier(left.expression) && vars[left.expression.text]) {
        const table = vars[left.expression.text];
        const field = left.name.text;
        const stored = canonical[table]?.[field];
        const usesDefault = node.operatorToken.kind === ts.SyntaxKind.BarBarToken ? !stored : stored === null || stored === undefined;
        if (usesDefault) {
          const value = evaluate(node.right, sf);
          add({ table, page: "(site-wide)", section: field, file, rendered: "rendered", path: field, value: short(isDynamic(value) ? `(code: ${value.__dynamic})` : value), reason: stored === "" ? "empty-field" : "missing-field", action: "seed" });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

// 5. Services: built-in detail content and the 4 fixed routes
const transpiled = ts.transpileModule(readFileSync(join(ROOT, "lib/content/fallback-services.ts"), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const tmp = join(outDir, ".fallback-services.mjs");
writeFileSync(tmp, transpiled);
const { fallbackServiceDetails } = await import(pathToFileURL(resolve(tmp)).href);
const services = db("services");
const winners = new Map(
  fallbackServiceDetails.map((detail) => [
    detail.routeSlug,
    [...detail.serviceSlugs].reverse().map((slug) => services.find((s) => s.slug === slug)).find(Boolean) ?? null,
  ])
);
// The page a service links to is decided by SERVICE_DETAIL_PATHS in data.ts.
const detailPaths = evaluateIdentifier("SERVICE_DETAIL_PATHS", sourceFile(join(ROOT, "lib/content/data.ts")), 0);
for (const service of services) {
  const path = detailPaths?.[service.slug];
  const route = path ? fallbackServiceDetails.find((d) => `/${d.routeSlug}` === path) : null;
  const winner = route ? winners.get(route.routeSlug) : null;
  const where = { table: "services", page: "services", section: service.slug, file: "lib/content/fallback-services.ts" };
  if (route && winner?.slug !== service.slug) {
    add({ ...where, rendered: `no own page (URL shows /${route.routeSlug})`, path: "(detail page)", value: `content of /${route.routeSlug}`, reason: "shared-page", action: "own-page" });
    continue;
  }
  if (!route) continue;
  const detail = service.detail ?? {};
  const pick = (path, stored, fallback) => {
    const empty = Array.isArray(stored) ? !stored.length : !stored;
    if (empty && fallback !== undefined && fallback !== null && !(Array.isArray(fallback) && !fallback.length)) {
      add({ ...where, rendered: `/${route.routeSlug}`, path, value: short(fallback), reason: "missing-field", action: "seed" });
    }
  };
  pick("heroTitle (blurb)", service.blurb, route.heroTitle);
  pick("lead (intro)", service.intro, route.lead);
  pick("detail.number", detail.number, route.number);
  pick("detail.introHeadingPrefix", detail.introHeadingPrefix, route.introHeadingPrefix);
  pick("detail.introHeadingEmphasis", detail.introHeadingEmphasis, route.introHeadingEmphasis);
  pick("detail.introParagraphs", detail.introParagraphs, route.introParagraphs);
  pick("detail.sectionLabel", detail.sectionLabel, route.sectionLabel);
  route.pair.forEach((card, i) => ["number", "title", "body"].forEach((f) => pick(`detail.pair[${i}].${f}`, detail.pair?.[i]?.[f], card[f])));
  ["heading", "body", "label", "href"].forEach((f) => pick(`detail.cta.${f}`, detail.cta?.[f], route.cta[f]));
  pick("detail.explore.label", detail.explore?.label, route.exploreLabel);
  pick("detail.explore.href", detail.explore?.href, route.exploreHref);
  pick("deliverables", service.deliverables, route.deliverables);
  pick("faqs → faqs table", service.faqs, route.faqs);
  pick("seo_title", service.seo_title, route.seoTitle);
  pick("seo_description", service.seo_description, route.seoDescription);
}

// 6. Careers roles: built-in role details and meta-only type/location
const careersSf = sourceFile(join(ROOT, "lib/content/careers.ts"));
const roleDetails = evaluateIdentifier("FALLBACK_ROLE_DETAILS", careersSf, 0);
const roleSlug = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "role";
for (const role of db("careers_roles")) {
  const slug = role.slug?.trim() || roleSlug(role.title);
  const where = { table: "careers_roles", page: "careers", section: slug, file: "lib/content/careers.ts", rendered: `/careers/${slug}` };
  const emptyDetails = ["description", "responsibilities", "requirements", "nice_to_have"].every((f) => !role[f]?.trim());
  if (emptyDetails && roleDetails?.[slug]) {
    for (const [field, column] of [["description", "description"], ["responsibilities", "responsibilities"], ["requirements", "requirements"], ["niceToHave", "nice_to_have"]]) {
      add({ ...where, path: column, value: short(roleDetails[slug][field]), reason: "missing-field", action: "seed" });
    }
  }
  if (!role.employment_type && role.meta) add({ ...where, path: "employment_type (from meta)", value: role.meta.split("·")[0].trim(), reason: "derived-from-meta", action: "seed" });
  if (!role.location && role.meta?.includes("·")) add({ ...where, path: "location (from meta)", value: role.meta.split("·").slice(1).join("·").trim(), reason: "derived-from-meta", action: "seed" });
}

// 7. Invented placeholders that will be hidden (never seeded)
for (const t of db("testimonials")) {
  const where = { table: "testimonials", page: "homepage", section: `testimonial ${t.number ?? t.id.slice(0, 8)}`, file: "components/homepage-sections.tsx", rendered: "rendered" };
  if (!t.client_name) add({ ...where, path: "client_name", value: "Client name", reason: "placeholder", action: "hide-when-empty" });
  if (!t.client_role) add({ ...where, path: "client_role", value: "Role · Company", reason: "placeholder", action: "hide-when-empty" });
}
for (const p of db("projects")) {
  if (!p.cover_image_path) {
    add({ table: "projects", page: "work / homepage", section: p.slug, file: "components/homepage-sections.tsx, components/portfolio-card.tsx", rendered: "rendered", path: "mockup visual (no cover image)", value: `built-in mockup text + "… / CONCEPT" label (visual: ${p.visual_key})`, reason: "invented-mockup", action: "hide-when-empty" });
  }
}
const shared = pageSections.find((r) => r.page_key === "case-studies" && r.section_key === "shared")?.content ?? {};
for (const field of ["stats", "projectType", "disclaimer"]) {
  if (shared[field] !== undefined) add({ table: "page_sections", page: "case-studies", section: "shared", file: "app/(drawtiq)/case-study/[project]/page.tsx", rendered: "every case study", path: field, value: short(shared[field]), reason: "shared-across-projects", action: field === "disclaimer" ? "keep-shared (shown only for concept projects)" : "retire (Option B: per-project, start empty)" });
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

writeFileSync(join(outDir, "fallback-inventory.json"), JSON.stringify({ generatedAt: new Date().toISOString(), entries }, null, 2) + "\n");

const byAction = entries.reduce((acc, e) => ((acc[e.action] = (acc[e.action] || 0) + 1), acc), {});
const groups = entries.reduce((acc, e) => {
  const key = `${e.table} · ${e.page} · ${e.section}`;
  (acc[key] ||= []).push(e);
  return acc;
}, {});
const md = [
  "# Fallback inventory",
  "",
  `Generated ${new Date().toISOString()} from \`${dataDir}\` (public rows only).`,
  "",
  "Actions: **seed** = copy this built-in value into the database before rendering changes · **hide-when-empty** = invented content that will disappear · **retire** / **move-into-content** / **map-to-read-key** / **own-page** = handled by the restructuring.",
  "",
  "| Action | Entries |",
  "|---|---|",
  ...Object.entries(byAction).sort().map(([action, n]) => `| ${action} | ${n} |`),
  "",
  ...Object.entries(groups).flatMap(([group, list]) => [
    `## ${group}`,
    list[0].rendered ? `Rendered: ${list[0].rendered} · Source: \`${list[0].file}\`` : `Source: \`${list[0].file}\``,
    "",
    "| Field | Reason | Action | Built-in value |",
    "|---|---|---|---|",
    ...list.map((e) => `| \`${e.path}\` | ${e.reason} | ${e.action} | ${String(e.value).replace(/\|/g, "\\|").replace(/\n/g, " ")} |`),
    "",
  ]),
].join("\n");
writeFileSync(join(outDir, "fallback-inventory.md"), md);

console.log(`${entries.length} entries across ${Object.keys(groups).length} sections`);
console.table(byAction);
