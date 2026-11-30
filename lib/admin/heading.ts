/**
 * Headings with emphasis, edited as plain fields.
 *
 * The public site renders a small markup vocabulary in headings: line breaks
 * (<br />), italic emphasis (<em>) and the outlined hero word
 * (<span class="headline-outline">). Editors never see that markup: each line
 * is plain text plus an optional highlighted phrase and its style, and these
 * helpers convert both ways. Anything else is stripped, so saved headings can
 * only contain the vocabulary the site already styles.
 */

export type HighlightStyle = "italic" | "outline";

export type HeadingLine = {
  text: string;
  /** A phrase inside `text` to highlight; empty = no highlight. */
  highlight: string;
  style: HighlightStyle;
};

const BREAK = /\s*<br\s*\/?>\s*/gi;
const TAG = /<[^>]*>/g;
const EMPHASIS = /<em\b[^>]*>([\s\S]*?)<\/em>|<span\s+class=["']headline-outline["']\s*>([\s\S]*?)<\/span>/i;

/** Plain text of a fragment: tags removed, `<` and `>` never kept. */
export function plainText(value: string): string {
  return value.replace(TAG, "").replace(/[<>]/g, "");
}

export function parseHeading(html: string | null | undefined): HeadingLine[] {
  const source = (html ?? "").trim();
  if (!source) return [{ text: "", highlight: "", style: "italic" }];
  return source.split(BREAK).map((line) => {
    const match = line.match(EMPHASIS);
    const highlight = match ? plainText(match[1] ?? match[2] ?? "") : "";
    const style: HighlightStyle = match && match[2] !== undefined ? "outline" : "italic";
    return { text: plainText(line), highlight, style };
  });
}

export function serializeHeading(lines: HeadingLine[]): string {
  return lines
    .map((line) => {
      const text = plainText(line.text);
      const highlight = plainText(line.highlight).trim();
      if (!highlight) return text;
      const at = text.indexOf(highlight);
      if (at < 0) return text;
      const open = line.style === "outline" ? '<span class="headline-outline">' : "<em>";
      const close = line.style === "outline" ? "</span>" : "</em>";
      return `${text.slice(0, at)}${open}${highlight}${close}${text.slice(at + highlight.length)}`;
    })
    .filter((line, index, all) => line.length > 0 || all.length === 1)
    .join("<br />");
}

/** Normalised form used to check that a heading survives the round trip. */
export function normalizeHeading(html: string): string {
  return (html ?? "").trim().replace(BREAK, "<br />").replace(/class='headline-outline'/g, 'class="headline-outline"');
}

/** True when the stored markup is fully expressible with the plain fields. */
export function headingRoundTrips(html: string | null | undefined): boolean {
  const source = normalizeHeading(html ?? "");
  return serializeHeading(parseHeading(source)) === source;
}

/** Multi-line plain text (stored with <br />) ⇄ textarea text. */
export function breaksToText(value: string | null | undefined): string {
  return plainText((value ?? "").replace(BREAK, "\n"));
}

export function textToBreaks(value: string): string {
  return value
    .split(/\r?\n/)
    .map((line) => plainText(line).trim())
    .filter((line, index, all) => line || index < all.length - 1)
    .join("<br />");
}

/** Removes any markup the site does not style from a heading-like value. */
export function sanitizeHeadingMarkup(value: string): string {
  return serializeHeading(parseHeading(value));
}
