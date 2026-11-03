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
  | "heading";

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
};
