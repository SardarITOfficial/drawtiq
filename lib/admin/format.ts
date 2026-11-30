/**
 * The studio works in Bangladesh, so every time in the admin and in
 * notification emails is shown in Dhaka time (GMT+6, no daylight saving),
 * whatever time zone the server runs in.
 */
export const ADMIN_TIME_ZONE = "Asia/Dhaka";

/** "Nov 26, 2026, 7:43 PM GMT+6" for emails, where the zone must be stated. */
export function formatStudioDateTime(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: ADMIN_TIME_ZONE }).format(date)} GMT+6`;
}

export function formatAdminDate(value: string | null | undefined) {
  if (!value) {
    return "—";
  }

  try {
    return new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeZone: ADMIN_TIME_ZONE,
    }).format(new Date(value));
  } catch {
    return "—";
  }
}

export function formatAdminDateTime(value: string | null | undefined) {
  if (!value) {
    return "—";
  }

  try {
    return new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: ADMIN_TIME_ZONE,
    }).format(new Date(value));
  } catch {
    return "—";
  }
}

export function truncate(value: string | null | undefined, length = 90) {
  if (!value) {
    return "";
  }

  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}
