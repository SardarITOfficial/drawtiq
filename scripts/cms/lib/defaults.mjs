// Shared static evaluation of the site's built-in defaults (TypeScript AST).
// Used by fallback-inventory.mjs and build-migration-a.mjs.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";

export const ROOT = process.cwd();
export const rel = (file) => relative(ROOT, file).split("\\").join("/");

export const DYNAMIC = (text) => ({ __dynamic: text.slice(0, 80) });
export const isDynamic = (value) => value && typeof value === "object" && "__dynamic" in value;
const sourceCache = new Map();

export function sourceFile(file) {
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
export function findInitializer(sf, name) {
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

export function evaluate(node, sf, depth = 0) {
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

export function evaluateIdentifier(name, sf, depth) {
  if (name === "undefined") return undefined;
  const found = findInitializer(sf, name);
  return found ? evaluate(found.node, found.sf, depth + 1) : DYNAMIC(name);
}

export function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules" || name.startsWith(".")) return [];
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/** Every call to `fnName("literal", "literal", defaults)` (or with a non-literal first arg for getSection/section). */
export function findCalls(files, fnName, keyArgIndexes) {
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


/**
 * Walks a default value against the stored value using a renderer's merge
 * rule and reports every path where the default is what visitors see.
 *  - "deep"     pageContent/About: arrays replaced, objects deep-merged, `??`.
 *  - "homepage" getSection: same, but only keys present in the defaults survive.
 */
export function compare(base, stored, path, report) {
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

export function extraKeys(base, stored, path = "") {
  if (!stored || typeof stored !== "object" || Array.isArray(stored) || !base || typeof base !== "object" || Array.isArray(base)) return [];
  return Object.keys(stored).flatMap((key) =>
    key in base ? extraKeys(base[key], stored[key], path ? `${path}.${key}` : key) : [path ? `${path}.${key}` : key]
  );
}

