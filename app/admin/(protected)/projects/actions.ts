"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { PUBLIC_CONTENT_TAG } from "@/lib/content/cache";
import { describeDbError } from "@/lib/admin/errors";
import type { AdminActionResult } from "@/lib/admin/action-result";
import {
  formJsonArray,
  formString,
  mergeFieldErrors,
  zodFieldErrors,
} from "@/lib/admin/form-data";
import { projectInputSchema, uuidSchema } from "@/lib/validation/content";
import { cleanRichDoc } from "@/lib/content/rich-text";

function revalidateProject(id?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  revalidatePath("/work");
  revalidatePath("/case-study/[project]", "page");
  revalidateTag(PUBLIC_CONTENT_TAG);
  if (id) {
    revalidatePath(`/admin/projects/${id}`);
  }
}

/** Keeps only { src, alt } items with an https URL or a site path. */
function cleanGallery(items: unknown[]) {
  return items
    .map((item) => (item && typeof item === "object" ? (item as Record<string, unknown>) : typeof item === "string" ? { src: item } : {}))
    .map((item) => ({ src: String(item.src ?? "").trim().slice(0, 500), alt: String(item.alt ?? "").trim().slice(0, 200) }))
    .filter((item) => /^https:\/\//.test(item.src) || (item.src.startsWith("/") && !item.src.startsWith("//")))
    .slice(0, 100);
}

export async function saveProject(
  formData: FormData
): Promise<AdminActionResult> {
  const { supabase } = await requirePermission("content:write");
  const id = formString(formData, "id").trim();
  // Gallery images ({ src, alt }); when the form has no gallery field the stored value is kept.
  const rawGallery = formData.has("gallery") ? formJsonArray(formData, "gallery") : { value: [] as unknown[], error: null as string | null };
  const gallery = { error: rawGallery.error, value: cleanGallery(rawGallery.value ?? []) };
  const jsonErrors: Record<string, string[]> = {};

  if (gallery.error) {
    jsonErrors.gallery = [gallery.error];
  }

  if (id && !uuidSchema.safeParse(id).success) {
    return { ok: false, error: "Invalid project id." };
  }

  const parsed = projectInputSchema.safeParse({
    slug: formString(formData, "slug"),
    title: formString(formData, "title"),
    subtitle: formString(formData, "subtitle"),
    category: formString(formData, "category"),
    discipline: formString(formData, "discipline"),
    industry: formString(formData, "industry"),
    scope: formString(formData, "scope"),
    summary: formString(formData, "summary"),
    challenge: formString(formData, "challenge"),
    approach: formString(formData, "approach"),
    solution: formString(formData, "solution"),
    outcome: formString(formData, "outcome"),
    visual_key: formString(formData, "visual_key") || "custom",
    cover_image_path: formString(formData, "cover_image_path"),
    background_color: formString(formData, "background_color"),
    gallery: gallery.value,
    featured: formData.get("featured"),
    status: formString(formData, "status") || "draft",
    sort_order: formString(formData, "sort_order") || "0",
    seo_title: formString(formData, "seo_title"),
    seo_description: formString(formData, "seo_description"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: mergeFieldErrors(jsonErrors, zodFieldErrors(parsed.error)),
    };
  }

  if (Object.keys(jsonErrors).length > 0) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: jsonErrors,
    };
  }

  // CMS v2 case-study fields, only when the form shows them.
  const extras: Record<string, unknown> = {};
  if (formData.has("project_type")) extras.project_type = formString(formData, "project_type").trim().slice(0, 120) || null;
  if (formData.has("stats")) {
    const stats = formJsonArray(formData, "stats");
    extras.stats = (stats.value ?? [])
      .map((item) => (item && typeof item === "object" ? (item as Record<string, unknown>) : {}))
      .map((item) => ({ number: String(item.number ?? "").trim().slice(0, 40), label: String(item.label ?? "").trim().slice(0, 120) }))
      .filter((item) => item.number || item.label)
      .slice(0, 4);
  }
  if (formData.has("project_type")) extras.is_concept = formData.get("is_concept") === "on";
  if (formData.has("external_url")) {
    const url = formString(formData, "external_url").trim();
    if (url && !/^https?:\/\/\S+$/i.test(url)) {
      return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { external_url: ["Use a full link starting with https://"] } };
    }
    extras.external_url = url.slice(0, 500) || null;
    extras.external_label = formString(formData, "external_label").trim().slice(0, 80) || null;
  }
  if (formData.has("content")) {
    let doc: unknown = null;
    try {
      doc = JSON.parse(formString(formData, "content") || "null");
    } catch {
      return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { content: ["The content could not be read. Please try again."] } };
    }
    const content = cleanRichDoc(doc);
    if (content && JSON.stringify(content).length > 250000) {
      return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { content: ["The content is too long."] } };
    }
    extras.content = content;
  }
  if (formData.has("lead")) extras.lead = formString(formData, "lead").trim().slice(0, 600) || null;
  const { gallery: parsedGallery, ...baseData } = parsed.data as typeof parsed.data & { gallery?: unknown };
  // The subtitle is no longer edited in the form (the site does not show it);
  // a stored value is kept as it is rather than erased on save.
  const { subtitle, ...withoutSubtitle } = baseData as typeof baseData & { subtitle?: string | null };
  const record = {
    ...withoutSubtitle,
    ...(formData.has("subtitle") ? { subtitle } : {}),
    ...(formData.has("gallery") ? { gallery: parsedGallery } : {}),
    ...extras,
  };

  // Before 20261103000100 the column is missing: save everything else, and
  // only stop when a colour was actually chosen.
  const { background_color: backgroundColor, ...withoutColor } = record as typeof record & { background_color?: string | null };
  const missingColumn = (error: { code?: string; message?: string }) =>
    (error.code === "42703" || error.code === "PGRST204") && /background_color/.test(error.message ?? "");
  const COLOR_MIGRATION =
    "The background colour needs 20261103000100_project_background_color.sql. Apply it in the Supabase SQL Editor and save again.";

  if (id) {
    let { data, error } = await supabase
      .from("projects")
      .update(record)
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error && missingColumn(error)) {
      if (backgroundColor) return { ok: false, error: COLOR_MIGRATION };
      ({ data, error } = await supabase
        .from("projects")
        .update(withoutColor)
        .eq("id", id)
        .select("id")
        .maybeSingle());
    }

    if (error) {
      return { ok: false, error: describeDbError(error) };
    }

    if (!data) {
      return {
        ok: false,
        error: "Project not found or you no longer have permission to edit it.",
      };
    }

    revalidateProject(id);
    return { ok: true, id };
  }

  let { data, error } = await supabase
    .from("projects")
    .insert(record)
    .select("id")
    .single();

  if (error && missingColumn(error)) {
    if (backgroundColor) return { ok: false, error: COLOR_MIGRATION };
    ({ data, error } = await supabase
      .from("projects")
      .insert(withoutColor)
      .select("id")
      .single());
  }

  if (error || !data) {
    return { ok: false, error: error ? describeDbError(error) : "The project could not be saved." };
  }

  revalidateProject(data.id);
  return { ok: true, id: data.id };
}

export async function deleteProject(id: string): Promise<AdminActionResult> {
  const { supabase } = await requirePermission("content:write");

  if (!uuidSchema.safeParse(id).success) {
    return { ok: false, error: "Invalid project id." };
  }

  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { ok: false, error: describeDbError(error) };
  }

  if (!data) {
    return {
      ok: false,
      error: "Project not found or you no longer have permission to delete it.",
    };
  }

  revalidateProject(id);
  return { ok: true, id };
}
