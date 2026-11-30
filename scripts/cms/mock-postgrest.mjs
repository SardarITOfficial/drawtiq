// Local read-only stand-in for the Supabase REST API, for testing rendering
// against a dataset (e.g. the Migration A result) without touching Supabase.
//
//   node scripts/cms/mock-postgrest.mjs <dataDir> [port=54321]
//
// Serves GET /rest/v1/<table> with the filters the site uses (eq, neq, in,
// is, gt/gte/lt/lte, order, limit, select) and applies the same visibility as
// the anon role's RLS: rows with is_visible = false and unpublished projects,
// services and posts are never returned. Writes are refused.

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const [dataDir, portArg] = process.argv.slice(2);
const port = Number(portArg || 54321);
const PUBLISHED = new Set(["projects", "services", "blog_posts"]);

function load(table) {
  const file = join(dataDir, `${table}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}

function visible(table, rows) {
  return rows.filter((row) => {
    if ("is_visible" in row && row.is_visible === false) return false;
    if (PUBLISHED.has(table) && row.status !== "published") return false;
    return true;
  });
}

const parseValue = (raw) => {
  if (raw === "null") return null;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return raw;
};

function matches(row, column, expr) {
  const dot = expr.indexOf(".");
  const op = expr.slice(0, dot);
  const raw = decodeURIComponent(expr.slice(dot + 1));
  const value = row[column];
  switch (op) {
    case "eq": return String(value) === raw;
    case "neq": return String(value) !== raw;
    case "is": return value === parseValue(raw);
    case "in": return raw.replace(/^\(|\)$/g, "").split(",").map((v) => v.replace(/^"|"$/g, "")).includes(String(value));
    case "gt": return value > raw;
    case "gte": return value >= raw;
    case "lt": return value < raw;
    case "lte": return value <= raw;
    default: return true;
  }
}

function sortRows(rows, order) {
  const keys = order.split(",").map((part) => {
    const [column, ...flags] = part.split(".");
    return { column, desc: flags.includes("desc"), nullsFirst: flags.includes("nullsfirst") };
  });
  return [...rows].sort((a, b) => {
    for (const { column, desc, nullsFirst } of keys) {
      const x = a[column];
      const y = b[column];
      if (x === y) continue;
      if (x === null || x === undefined) return nullsFirst ? -1 : 1;
      if (y === null || y === undefined) return nullsFirst ? 1 : -1;
      const cmp = x < y ? -1 : 1;
      return desc ? -cmp : cmp;
    }
    return 0;
  });
}

createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(JSON.stringify(body));
  };
  if (req.method !== "GET" && req.method !== "HEAD") return send(405, { message: "read-only mock" });
  const match = url.pathname.match(/^\/rest\/v1\/([a-z_]+)$/);
  if (!match) return send(404, { message: "not found" });
  const table = match[1];
  const all = load(table);
  if (!all) return send(404, { code: "PGRST205", message: `Could not find the table 'public.${table}' in the schema cache` });

  let rows = visible(table, all);
  for (const [key, expr] of url.searchParams) {
    if (["select", "order", "limit", "offset"].includes(key)) continue;
    rows = rows.filter((row) => matches(row, key, expr));
  }
  if (url.searchParams.get("order")) rows = sortRows(rows, url.searchParams.get("order"));
  const offset = Number(url.searchParams.get("offset") || 0);
  const limit = url.searchParams.get("limit");
  rows = rows.slice(offset, limit ? offset + Number(limit) : undefined);

  const select = url.searchParams.get("select");
  if (select && select !== "*") {
    const cols = select.split(",").map((c) => c.trim().split(":").pop());
    rows = rows.map((row) => Object.fromEntries(cols.map((c) => [c, row[c]])));
  }

  if ((req.headers.accept || "").includes("vnd.pgrst.object")) {
    if (rows.length !== 1) {
      return send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${rows.length} rows` });
    }
    return send(200, rows[0]);
  }
  send(200, rows, { "content-range": `0-${Math.max(rows.length - 1, 0)}/${rows.length}` });
}).listen(port, () => console.log(`mock PostgREST on http://localhost:${port} serving ${dataDir}`));
