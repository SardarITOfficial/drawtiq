/** True when a CMS value has visible text. */
export function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * A CMS link renders only when it has both a label and a destination, so a
 * cleared field never leaves an empty button behind.
 */
export function showLink(label: unknown, href?: unknown): boolean {
  return hasText(label) && (href === undefined || hasText(href));
}

/**
 * Same shape as `value` with every text emptied, every list cleared and every
 * flag off. In CMS v2 stored content is merged onto this instead of the
 * built-in copy, so missing fields stay empty instead of being invented.
 */
export function blankLike<T>(value: T): T {
  if (Array.isArray(value)) return [] as unknown as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, blankLike(item)])
    ) as T;
  }
  if (typeof value === "string") return "" as unknown as T;
  if (typeof value === "boolean") return false as unknown as T;
  return value;
}
