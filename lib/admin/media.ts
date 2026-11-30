import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { PAGE_SECTIONS } from "@/lib/admin/section-fields";
import type { MediaFile, MediaLibraryData, MediaPlace } from "@/lib/admin/media-types";

export const MEDIA_BUCKET = "media";
const IMAGE_EXTENSION = /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i;
const PUBLIC_PREFIX = `/storage/v1/object/public/${MEDIA_BUCKET}/`;

/** Every file in the media bucket (folders walked recursively). */
export async function listMediaFiles(supabase: SupabaseClient): Promise<MediaFile[]> {
  const files: MediaFile[] = [];
  const bucket = supabase.storage.from(MEDIA_BUCKET);

  async function walk(prefix: string, depth: number) {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await bucket.list(prefix, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
      if (error) throw new Error(error.message);
      for (const item of data ?? []) {
        const path = prefix ? `${prefix}/${item.name}` : item.name;
        // Folders have no id; ".emptyFolderPlaceholder" files are Supabase internals.
        if (!item.id) {
          if (depth < 6) await walk(path, depth + 1);
          continue;
        }
        if (item.name === ".emptyFolderPlaceholder") continue;
        const metadata = (item.metadata ?? {}) as { size?: number; mimetype?: string };
        files.push({
          path,
          name: item.name,
          folder: prefix,
          url: bucket.getPublicUrl(path).data.publicUrl,
          size: typeof metadata.size === "number" ? metadata.size : null,
          type: metadata.mimetype ?? null,
          createdAt: item.created_at ?? null,
        });
      }
      if ((data ?? []).length < 1000) break;
    }
  }

  await walk("", 0);
  return files.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

type UsageSource = {
  table: string;
  select: string;
  label: (row: Record<string, unknown>) => string;
  href: (row: Record<string, unknown>) => string;
};

/** The admin workspace that edits a section row, else its raw record page. */
function sectionHref(table: string, row: Record<string, unknown>) {
  for (const [page, defs] of Object.entries(PAGE_SECTIONS)) {
    const match = defs.some(
      (def) => def.table === table && def.key === row.section_key && (table !== "page_sections" || def.pageKey === row.page_key)
    );
    if (match) return `/admin/pages/${page}/section/${table}/${row.id}`;
  }
  return `/admin/cms/${table}/${row.id}`;
}

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : "");

const SOURCES: UsageSource[] = [
  { table: "projects", select: "*", label: (r) => `Project · ${text(r.title) || r.slug}`, href: (r) => `/admin/projects/${r.id}` },
  { table: "services", select: "*", label: (r) => `Service · ${text(r.title) || r.slug}`, href: (r) => `/admin/services/${r.id}` },
  { table: "blog_posts", select: "*", label: (r) => `Insight · ${text(r.title) || r.slug}`, href: (r) => `/admin/posts/${r.id}` },
  { table: "team_members", select: "*", label: (r) => `Team · ${text(r.name) || text(r.role)}`, href: (r) => `/admin/cms/team_members/${r.id}` },
  { table: "testimonials", select: "*", label: (r) => `Testimonial · ${text(r.label) || text(r.number)}`, href: (r) => `/admin/cms/testimonials/${r.id}` },
  { table: "homepage_sections", select: "*", label: (r) => `Homepage · ${r.section_key}`, href: (r) => sectionHref("homepage_sections", r) },
  { table: "about_sections", select: "*", label: (r) => `About · ${r.section_key}`, href: (r) => sectionHref("about_sections", r) },
  { table: "page_sections", select: "*", label: (r) => `${r.page_key} · ${r.section_key}`, href: (r) => sectionHref("page_sections", r) },
  { table: "global_settings", select: "*", label: () => "General settings", href: () => "/admin/settings" },
];

/** Image references inside any stored value (public storage URLs and site paths). */
function imageRefs(value: unknown, found: Set<string>) {
  if (typeof value === "string") {
    const candidate = value.trim();
    if (candidate.includes(PUBLIC_PREFIX)) found.add(candidate.split("?")[0]);
    else if (candidate.startsWith("/") && !candidate.startsWith("//") && IMAGE_EXTENSION.test(candidate)) found.add(candidate.split("?")[0]);
    return;
  }
  if (Array.isArray(value)) value.forEach((item) => imageRefs(item, found));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => imageRefs(item, found));
}

/** Where each image is used: keyed by storage path, or by site path for built-in images. */
export async function findMediaUsage(supabase: SupabaseClient): Promise<Record<string, MediaPlace[]>> {
  const usage: Record<string, MediaPlace[]> = {};
  const results = await Promise.all(
    SOURCES.map(async (source) => ({ source, result: await supabase.from(source.table).select(source.select) }))
  );
  for (const { source, result } of results) {
    if (result.error) continue; // A table the role cannot read is skipped, not fatal.
    for (const row of (result.data ?? []) as unknown as Record<string, unknown>[]) {
      const refs = new Set<string>();
      imageRefs(row, refs);
      for (const ref of refs) {
        const key = ref.includes(PUBLIC_PREFIX) ? decodeURIComponent(ref.split(PUBLIC_PREFIX)[1]) : ref;
        const place = { label: source.label(row), href: source.href(row) };
        const list = (usage[key] ??= []);
        if (!list.some((item) => item.href === place.href)) list.push(place);
      }
    }
  }
  return usage;
}

export async function loadMediaLibrary(supabase: SupabaseClient): Promise<MediaLibraryData> {
  const [files, usage] = await Promise.all([listMediaFiles(supabase), findMediaUsage(supabase)]);
  const builtIn = Object.keys(usage)
    .filter((key) => key.startsWith("/"))
    .sort()
    .map((path) => ({ path, name: path.split("/").pop() ?? path, url: path }));
  return { files, builtIn, usage };
}

/** Storage paths are kept inside the bucket: no "..", no leading slash. */
export function isSafeMediaPath(path: unknown): path is string {
  return (
    typeof path === "string" &&
    path.length > 0 &&
    path.length < 400 &&
    !path.startsWith("/") &&
    !path.split("/").some((part) => part === ".." || part === "." || part === "")
  );
}
