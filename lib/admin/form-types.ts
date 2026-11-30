export type AdminFormFieldType =
  | "text"
  | "email"
  | "number"
  | "textarea"
  | "select"
  | "checkbox"
  | "json"
  /** Path/URL input with upload to the media bucket and a preview. */
  | "image"
  /** Hex colour with a picker; empty keeps the built-in colour. */
  | "color"
  /** Not an input: a sub-heading that groups the fields after it. */
  | "heading"
  /** Repeatable groups of sub-fields, submitted as a JSON array. */
  | "repeater"
  /** A list of short texts, submitted as a JSON array. */
  | "list"
  /** A heading with an optional highlighted phrase per line (markup). */
  | "richHeading"
  /** Article body blocks (paragraphs, sub-headings, quotes, lists). */
  | "blocks"
  /** Any number of images ({ src, alt }) from the media library or uploads. */
  | "gallery"
  /** Formatted text (headings, size, weight, bold, italic, lists, links). */
  | "richText";

export type AdminFormField = {
  name: string;
  label: string;
  type: AdminFormFieldType;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  rows?: number;
  options?: { value: string; label: string }[];
  defaultValue?: string | number | boolean;
  fullWidth?: boolean;
  mono?: boolean;
  /** Storage folder for "image" fields, e.g. "services". */
  folder?: string;
  /** "repeater": the sub-fields of each item. */
  itemFields?: { name: string; label: string; kind: "text" | "textarea" | "url" }[];
  /** "repeater" / "list": singular item name and maximum count. */
  itemLabel?: string;
  maxItems?: number;
};
