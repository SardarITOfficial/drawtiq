// Phase 0: app-level permission snapshot of the admin.
//
//   node scripts/cms/permission-matrix.mjs [outFile]
//
// Lists the guard used by every admin page, layout and server action file,
// and flags exported server actions whose body has no permission guard.
// Re-run after each phase and diff the output: guards may only stay the same
// or get stricter.

import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ADMIN_ROLES_TABLE } from "./lib/roles.mjs";

const ROOT = "app/admin";
const GUARDS = /\b(requireAdmin|requirePermission|requirePagePermission|checkPermission|getAdminSession)\s*\(\s*([^)]*)\)/g;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const rows = [];
const unguarded = [];

for (const file of walk(ROOT)) {
  const source = readFileSync(file, "utf8");
  const isPage = /(^|[\\/])(page|layout)\.tsx$/.test(file);
  const isActions = /^["']use server["']/m.test(source);
  if (!isPage && !isActions) continue;

  const guards = [...source.matchAll(GUARDS)].map((m) => `${m[1]}(${m[2].trim()})`);
  rows.push({ file: relative(".", file).replace(/\\/g, "/"), kind: isActions ? "actions" : "page", guards: [...new Set(guards)] });

  if (isActions) {
    // Each exported async function must call a guard before doing work, either
    // directly or through another function in the same file that does.
    const bodies = new Map(
      [...source.matchAll(/(export )?async function (\w+)\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/g)].map((m) => [m[2], { exported: Boolean(m[1]), body: m[3] }])
    );
    const guarded = new Set();
    let changed = true;
    while (changed) {
      changed = false;
      for (const [name, { body }] of bodies) {
        if (guarded.has(name)) continue;
        GUARDS.lastIndex = 0;
        const direct = GUARDS.test(body);
        const viaHelper = [...guarded].some((helper) => new RegExp(`\\b${helper}\\s*\\(`).test(body));
        if (direct || viaHelper) { guarded.add(name); changed = true; }
      }
    }
    for (const [name, { exported }] of bodies) {
      if (exported && !guarded.has(name)) unguarded.push(`${relative(".", file).replace(/\\/g, "/")} → ${name}`);
    }
  }
}

rows.sort((a, b) => a.file.localeCompare(b.file));

const lines = [
  "# Admin permission snapshot",
  "",
  `Generated ${new Date().toISOString()}`,
  "",
  "## Roles → app permissions (lib/auth/roles.ts)",
  "",
  ADMIN_ROLES_TABLE(),
  "",
  "## Guards per admin page and server-action file",
  "",
  "| File | Kind | Guards |",
  "|---|---|---|",
  ...rows.map((r) => `| ${r.file} | ${r.kind} | ${r.guards.join("<br>") || "**none (inherits layout)**"} |`),
  "",
  "## Exported server actions with no guard in their body",
  "",
  ...(unguarded.length ? unguarded.map((u) => `- ${u}`) : ["- none"]),
  "",
];

const out = process.argv[2] || ".cms-phase0/permissions/app-permissions.md";
writeFileSync(out, lines.join("\n"));
console.log(`${rows.length} files scanned; ${unguarded.length} unguarded exported actions. Wrote ${out}`);
if (unguarded.length) console.log(unguarded.join("\n"));
