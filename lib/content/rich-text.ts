/**
 * Rich text for long descriptions (e.g. a project's case-study content).
 * Stored as a small JSON document, never as HTML: only the node types, marks
 * and style values listed here survive cleaning, so stored content can never
 * inject markup or scripts into the page.
 */

export const FONT_SIZES = [
  { value: "14px", label: "Small" },
  { value: "16px", label: "Body small" },
  { value: "18px", label: "Body" },
  { value: "22px", label: "Large" },
  { value: "28px", label: "Extra large" },
  { value: "36px", label: "Display" },
] as const;

export const FONT_WEIGHTS = [
  { value: "300", label: "Light" },
  { value: "400", label: "Regular" },
  { value: "500", label: "Medium" },
  { value: "600", label: "Semibold" },
  { value: "700", label: "Bold" },
  { value: "800", label: "Extra bold" },
] as const;

export type RichMark =
  | { type: "bold" | "italic" | "underline" | "strike" }
  | { type: "link"; attrs: { href: string } }
  | { type: "textStyle"; attrs: { fontSize?: string; fontWeight?: string } };

export type RichNode = {
  type: string;
  attrs?: Record<string, string | number>;
  content?: RichNode[];
  text?: string;
  marks?: RichMark[];
};

export type RichDoc = { type: "doc"; content: RichNode[] };

const BLOCKS = new Set(["paragraph", "heading", "bulletList", "orderedList", "listItem", "blockquote", "hardBreak", "horizontalRule", "text"]);
const SIZES = new Set<string>(FONT_SIZES.map((size) => size.value));
const WEIGHTS = new Set<string>(FONT_WEIGHTS.map((weight) => weight.value));
const SAFE_HREF = /^(https?:\/\/|mailto:|\/(?!\/)|#)/i;
const MAX_NODES = 6000;
const MAX_TEXT = 20000;

function cleanMarks(value: unknown): RichMark[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const marks: RichMark[] = [];
  for (const raw of value) {
    const mark = raw as { type?: unknown; attrs?: Record<string, unknown> };
    if (mark?.type === "bold" || mark?.type === "italic" || mark?.type === "underline" || mark?.type === "strike") {
      marks.push({ type: mark.type });
    } else if (mark?.type === "link") {
      const href = String(mark.attrs?.href ?? "").trim();
      if (SAFE_HREF.test(href) && href.length <= 500) marks.push({ type: "link", attrs: { href } });
    } else if (mark?.type === "textStyle") {
      const attrs: { fontSize?: string; fontWeight?: string } = {};
      const size = String(mark.attrs?.fontSize ?? "");
      const weight = String(mark.attrs?.fontWeight ?? "");
      if (SIZES.has(size)) attrs.fontSize = size;
      if (WEIGHTS.has(weight)) attrs.fontWeight = weight;
      if (attrs.fontSize || attrs.fontWeight) marks.push({ type: "textStyle", attrs });
    }
  }
  return marks.length ? marks : undefined;
}

/** Returns a safe copy of an editor document, or null when it has no content. */
export function cleanRichDoc(value: unknown): RichDoc | null {
  let nodes = 0;
  const clean = (raw: unknown, depth: number): RichNode | null => {
    const node = raw as { type?: unknown; attrs?: Record<string, unknown>; content?: unknown; text?: unknown; marks?: unknown };
    if (!node || typeof node.type !== "string" || !BLOCKS.has(node.type) || depth > 8 || ++nodes > MAX_NODES) return null;
    if (node.type === "text") {
      const text = typeof node.text === "string" ? node.text.slice(0, MAX_TEXT) : "";
      if (!text) return null;
      const marks = cleanMarks(node.marks);
      return marks ? { type: "text", text, marks } : { type: "text", text };
    }
    const out: RichNode = { type: node.type };
    if (node.type === "heading") out.attrs = { level: node.attrs?.level === 3 ? 3 : 2 };
    if (node.type === "orderedList") {
      const start = Number(node.attrs?.start);
      if (Number.isInteger(start) && start > 1 && start < 10000) out.attrs = { start };
    }
    if (Array.isArray(node.content)) {
      const children = node.content.map((child) => clean(child, depth + 1)).filter((child): child is RichNode => Boolean(child));
      if (children.length) out.content = children;
    }
    return out;
  };

  const doc = value as { type?: unknown; content?: unknown };
  if (!doc || doc.type !== "doc" || !Array.isArray(doc.content)) return null;
  const content = doc.content.map((child) => clean(child, 1)).filter((child): child is RichNode => Boolean(child));
  return hasRichText({ type: "doc", content }) ? { type: "doc", content } : null;
}

/** True when the document contains any visible text. */
export function hasRichText(doc: RichDoc | null | undefined): boolean {
  const visit = (node: RichNode): boolean => (node.type === "text" ? Boolean(node.text?.trim()) : (node.content ?? []).some(visit));
  return Boolean(doc?.content?.some(visit));
}

/** Plain Markdown version, for AI agents and llms.txt. */
export function richDocToMarkdown(doc: RichDoc | null | undefined): string {
  if (!doc) return "";
  const inline = (nodes: RichNode[] = []): string =>
    nodes
      .map((node) => {
        if (node.type === "hardBreak") return "  \n";
        let text = node.text ?? "";
        for (const mark of node.marks ?? []) {
          if (mark.type === "bold") text = `**${text}**`;
          else if (mark.type === "italic") text = `*${text}*`;
          else if (mark.type === "link") text = `[${text}](${mark.attrs.href})`;
        }
        return text;
      })
      .join("");
  const block = (node: RichNode, prefix = ""): string => {
    switch (node.type) {
      case "heading": return `${node.attrs?.level === 3 ? "###" : "##"} ${inline(node.content)}`;
      case "blockquote": return (node.content ?? []).map((child) => `> ${block(child)}`).join("\n");
      case "bulletList": return (node.content ?? []).map((item) => `${prefix}- ${(item.content ?? []).map((child) => block(child, prefix + "  ")).join("\n")}`).join("\n");
      case "orderedList": return (node.content ?? []).map((item, index) => `${prefix}${index + 1}. ${(item.content ?? []).map((child) => block(child, prefix + "   ")).join("\n")}`).join("\n");
      case "horizontalRule": return "---";
      default: return inline(node.content);
    }
  };
  return doc.content.map((node) => block(node)).filter(Boolean).join("\n\n");
}
