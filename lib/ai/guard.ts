import "server-only";
import { createHash } from "node:crypto";
import { getSiteUrl } from "@/lib/site-url";

/**
 * Best-effort request limits for the AI endpoints. Counts live in memory, so
 * each server instance keeps its own window; together with the same-site check
 * this stops casual abuse of the paid API, not a determined attacker.
 */
const windows = new Map<string, number[]>();

export function clientKey(request: Request, scope: string) {
  const ip =
    request.headers.get("x-nf-client-connection-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  return `${scope}:${createHash("sha256").update(ip).digest("hex").slice(0, 24)}`;
}

/** True when the key has made fewer than `limit` requests in the last `windowMs`. */
export function allowRequest(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (windows.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    windows.set(key, recent);
    return false;
  }
  recent.push(now);
  windows.set(key, recent);
  if (windows.size > 5000) {
    // Drop the oldest keys so memory stays bounded.
    for (const stale of Array.from(windows.keys()).slice(0, 1000)) windows.delete(stale);
  }
  return true;
}

/** Only the site's own pages (or local development) may call the AI endpoints. */
export function isSameSite(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const host = new URL(origin).host;
    const requestHost = request.headers.get("host");
    return host === requestHost || host === new URL(getSiteUrl()).host;
  } catch {
    return false;
  }
}
