/**
 * Symbols such as the north-east arrow, the eight-spoked asterisk and the
 * scissors have an emoji form. When the page font has no glyph for them,
 * iPhone/iPad Safari falls back to Apple Color Emoji and shows a coloured
 * emoji tile instead of a plain symbol. Variation selector 15 (U+FE0E) asks
 * every browser for the plain text form.
 *
 * Code writes the escaped form directly (backslash-u 2197, backslash-u FE0E);
 * CMS text goes through textGlyphs() when it is loaded, so editors can simply
 * type the symbol.
 */
const cp = (code: number) => String.fromCodePoint(code);
const VS15 = cp(0xfe0e);
const VS16 = cp(0xfe0f);

/** Unicode blocks that hold emoji-capable symbols (arrows, dingbats, shapes…). */
const RANGES: Array<[number, number]> = [
  [0x2190, 0x21ff], // arrows
  [0x2300, 0x23ff], // technical
  [0x2460, 0x24ff], // enclosed alphanumerics
  [0x25a0, 0x27bf], // shapes, misc symbols, dingbats
  [0x2900, 0x297f], // supplemental arrows
  [0x2b00, 0x2bff], // misc symbols and arrows
];
const CLASS = RANGES.map(([from, to]) => `${cp(from)}-${cp(to)}`).join("");
const EMOJI_CAPABLE = new RegExp(`([${CLASS}])(?!${VS15}|${VS16})`, "g");

/** Adds the text-presentation selector after emoji-capable symbols. */
export function textGlyphString(value: string): string {
  return value.replace(EMOJI_CAPABLE, `$1${VS15}`);
}

/** Deep version for loaded content objects; returns a new value. */
export function textGlyphs<T>(value: T): T {
  if (typeof value === "string") return textGlyphString(value) as T;
  if (Array.isArray(value)) return value.map((item) => textGlyphs(item)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, textGlyphs(item)])
    ) as T;
  }
  return value;
}
