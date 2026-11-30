import "server-only";

import { cache } from "react";
import { hasSupabaseEnv } from "@/lib/env";
import { getSupabasePublicClient } from "@/lib/supabase/public";

/**
 * CMS v2 switch.
 *
 * Migration A (supabase/migrations/*_cms_v2_content.sql) copies every value
 * the site used to render from built-in code into the database, then adds a
 * marker row: page_sections page_key "system", section_key "cms-v2".
 *
 * - Marker absent (before the migration): the site renders exactly as before,
 *   with built-in defaults filling anything missing.
 * - Marker present: the database is the only source. An empty field stays
 *   empty and its element is hidden; nothing is invented.
 *
 * Hiding the marker row (is_visible = false) switches the site back.
 */
export const CMS_V2_MARKER = { pageKey: "system", sectionKey: "cms-v2" } as const;

/**
 * Migration level recorded on the marker row: 0 = not migrated, 1 = Migration
 * A, 2 = Migration A2 (cover images, service previews and case-study leads
 * moved into the database). Values from built-in code are only used for
 * fields a higher level has not moved yet.
 */
export const getCmsVersion = cache(async (): Promise<number> => {
  if (process.env.PUBLIC_CONTENT_SOURCE?.trim().toLowerCase() === "fallback") return 0;
  if (!hasSupabaseEnv()) return 0;

  try {
    const { data, error } = await getSupabasePublicClient()
      .from("page_sections")
      .select("content")
      .eq("page_key", CMS_V2_MARKER.pageKey)
      .eq("section_key", CMS_V2_MARKER.sectionKey)
      .maybeSingle();
    if (error || !data) return 0;
    const version = Number((data.content as { version?: unknown } | null)?.version);
    return Number.isFinite(version) && version >= 1 ? version : 1;
  } catch {
    return 0;
  }
});

export const isCmsV2 = cache(async (): Promise<boolean> => (await getCmsVersion()) >= 1);

/**
 * Before v2, a built-in value stands in for a missing or empty stored value
 * (the previous `stored || fallback` behaviour). In v2 the stored value is
 * used as-is, so a cleared field renders nothing.
 */
export function storedOr<T>(v2: boolean, stored: T | null | undefined, fallback: T): T | null | undefined {
  if (v2) return stored;
  return (stored as unknown) ? stored : fallback;
}
