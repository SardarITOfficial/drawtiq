"use server";

import { revalidatePath } from "next/cache";
import { checkPermission } from "@/lib/auth";
import { uuidSchema } from "@/lib/validation/content";
import { applySectionFields, fieldsForSection, findSectionDef, type SectionTable } from "@/lib/admin/section-fields";
import { cmsTablePermission } from "../cms/config";

const SECTION_TABLES: SectionTable[] = ["homepage_sections", "page_sections", "about_sections"];

type SaveResult =
  | { ok: true; id: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Saves one website section from the section editor. Same permission as the
 * existing content editor (content:write for these tables, enforced again by
 * RLS). Only the fields the editor shows are written; every other stored key
 * is kept as it is.
 */
export async function saveSectionAction(input: {
  table: string;
  id: string;
  content: unknown;
  seo?: { title: string; description: string };
}): Promise<SaveResult> {
  if (!SECTION_TABLES.includes(input.table as SectionTable) || !uuidSchema.safeParse(input.id).success) {
    return { ok: false, error: "Unknown section." };
  }
  const table = input.table as SectionTable;
  const auth = await checkPermission(cmsTablePermission(table));
  if (!auth.ok) return { ok: false, error: auth.error };
  const { supabase } = auth;

  const { data: row, error: readError } = await supabase.from(table).select("*").eq("id", input.id).maybeSingle();
  if (readError || !row) return { ok: false, error: "This section no longer exists." };

  const def = findSectionDef(table, (row as { page_key?: string }).page_key, (row as { section_key: string }).section_key);
  if (!def) return { ok: false, error: "This section is not editable here. Use Advanced data." };

  const stored = ((row as { content?: unknown }).content ?? {}) as Record<string, unknown>;
  const fields = fieldsForSection(def, stored);

  // Pickers may only reference published projects and posts.
  const [{ data: projects }, { data: posts }] = await Promise.all([
    supabase.from("projects").select("slug").eq("status", "published"),
    supabase.from("blog_posts").select("slug").eq("status", "published"),
  ]);
  const submitted = input.content && typeof input.content === "object" ? (input.content as Record<string, unknown>) : {};
  const { value, errors } = applySectionFields(fields, stored, submitted, {
    projects: (projects ?? []).map((p: { slug: string }) => p.slug),
    posts: (posts ?? []).map((p: { slug: string }) => p.slug),
  });
  if (Object.keys(errors).length) {
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors: errors };
  }

  const update: Record<string, unknown> = { content: value };
  if (def.seo && table === "page_sections" && input.seo) {
    update.seo_title = String(input.seo.title ?? "").trim().slice(0, 120) || null;
    update.seo_description = String(input.seo.description ?? "").trim().slice(0, 320) || null;
  }

  const { error } = await supabase.from(table).update(update).eq("id", input.id);
  if (error) return { ok: false, error: "Could not save. Please try again." };

  revalidatePath("/", "layout");
  return { ok: true, id: input.id };
}

/**
 * Creates a missing page_sections record that the workspace knows about
 * (e.g. the SEO record of a page that never had one), starting empty.
 */
export async function createSectionAction(pageKey: string, sectionKey: string): Promise<SaveResult> {
  const def = findSectionDef("page_sections", pageKey, sectionKey);
  if (!def) return { ok: false, error: "Unknown section." };
  const auth = await checkPermission(cmsTablePermission("page_sections"));
  if (!auth.ok) return { ok: false, error: auth.error };

  const { data, error } = await auth.supabase
    .from("page_sections")
    .insert({ page_key: pageKey, section_key: sectionKey, content: def.defaults ?? {}, order_index: 0, is_visible: true })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "Could not create the section." };
  revalidatePath("/admin/pages", "layout");
  return { ok: true, id: (data as { id: string }).id };
}
