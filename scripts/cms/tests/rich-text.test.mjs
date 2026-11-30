// Safety tests for stored rich text: node scripts/cms/tests/rich-text.test.mjs
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "rich-"));
writeFileSync(join(dir, "rich.mjs"), ts.transpileModule(readFileSync("lib/content/rich-text.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
const { cleanRichDoc, hasRichText, richDocToMarkdown } = await import(pathToFileURL(join(dir, "rich.mjs")).href);

const p = (...content) => ({ type: "paragraph", content });
const t = (text, marks) => (marks ? { type: "text", text, marks } : { type: "text", text });

// Allowed formatting survives.
const good = cleanRichDoc({
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 3 }, content: [t("Brief")] },
    p(t("Big ", [{ type: "textStyle", attrs: { fontSize: "28px", fontWeight: "700" } }]), t("bold", [{ type: "bold" }]), t(" link", [{ type: "link", attrs: { href: "https://www.behance.net/x" } }])),
    { type: "bulletList", content: [{ type: "listItem", content: [p(t("one"))] }] },
  ],
});
assert.equal(good.content.length, 3);
assert.deepEqual(good.content[1].content[0].marks, [{ type: "textStyle", attrs: { fontSize: "28px", fontWeight: "700" } }]);
assert.equal(good.content[0].attrs.level, 3);

// Anything unsafe or unknown is removed.
const bad = cleanRichDoc({
  type: "doc",
  content: [
    p(t("x", [{ type: "link", attrs: { href: "javascript:alert(1)" } }, { type: "textStyle", attrs: { fontSize: "999px", fontWeight: "bold; color:red", color: "red" } }])),
    { type: "image", attrs: { src: "https://evil.example/x.png" } },
    { type: "iframe", attrs: { src: "https://evil.example" } },
    p({ type: "text", text: "<script>alert(1)</script>" }),
    { type: "heading", attrs: { level: 1, onclick: "x" }, content: [t("H")] },
  ],
});
assert.equal(bad.content.length, 3, "image and iframe nodes are dropped");
assert.equal(bad.content[0].content[0].marks, undefined, "unsafe link and style values are dropped");
assert.equal(bad.content[1].content[0].text, "<script>alert(1)</script>", "kept as plain text, never markup");
assert.deepEqual(bad.content[2].attrs, { level: 2 }, "only levels 2 and 3, no other attributes");

// Empty or invalid input stores nothing.
assert.equal(cleanRichDoc(null), null);
assert.equal(cleanRichDoc({ type: "doc", content: [p()] }), null);
assert.equal(cleanRichDoc({ type: "paragraph" }), null);
assert.equal(hasRichText(good), true);

// Markdown for agents.
assert.match(richDocToMarkdown(good), /^### Brief\n\nBig \*\*bold\*\*\[ link\]\(https:\/\/www\.behance\.net\/x\)\n\n- one$/);
console.log("rich text tests passed");
