"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { PUBLIC_CONTENT_TAG } from "@/lib/content/cache";
import { describeDbError } from "@/lib/admin/errors";
import type { AdminActionResult } from "@/lib/admin/action-result";
import {
  commaList,
  formJsonArray,
  formString,
  mergeFieldErrors,
  zodFieldErrors,
} from "@/lib/admin/form-data";
import { serviceInputSchema, uuidSchema } from "@/lib/validation/content";

/** Build services.detail from the detail_* fields, dropping blank values. */
function detailFromForm(formData: FormData) {
  const text = (name: string) => formString(formData, name).trim();
  const detail: Record<string, unknown> = {};
  const set = (key: string, value: string) => {
    if (value) detail[key] = value.slice(0, 2000);
  };

  set("number", text("detail_number"));
  set("heroTitle", text("detail_hero_title"));
  set("sectionLabel", text("detail_section_label"));
  set("introHeadingPrefix", text("detail_intro_heading"));
  set("introHeadingEmphasis", text("detail_intro_emphasis"));
  const background = text("detail_image_background");
  if (/^#[0-9a-f]{6}$/i.test(background)) detail.imageBackground = background;

  const paragraphs = text("detail_intro_paragraphs")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .slice(0, 8);
  if (paragraphs.length) detail.introParagraphs = paragraphs;

  const pair = [1, 2].map((index) => ({
    number: text(`detail_pair_${index}_number`),
    title: text(`detail_pair_${index}_title`),
    body: text(`detail_pair_${index}_body`),
  }));
  if (pair.some((card) => card.number || card.title || card.body)) detail.pair = pair;

  const cta = {
    heading: text("detail_cta_heading"),
    body: text("detail_cta_body"),
    label: text("detail_cta_label"),
    href: text("detail_cta_href"),
  };
  if (cta.heading || cta.body || cta.label || cta.href) detail.cta = cta;

  const explore = { label: text("detail_explore_label"), href: text("detail_explore_href") };
  if (explore.label || explore.href) detail.explore = explore;

  return detail;
}

function isMissingColumn(code: string | undefined) {
  return code === "42703" || code === "PGRST204";
}

function revalidateService(id?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/services");
  revalidatePath("/services");
  revalidatePath("/service-ui-ux");
  revalidatePath("/service-graphic-design");
  revalidatePath("/service-motion-design");
  revalidatePath("/service-video-editing");
  revalidateTag(PUBLIC_CONTENT_TAG);
  if (id) {
    revalidatePath(`/admin/services/${id}`);
  }
}

export async function saveService(
  formData: FormData
): Promise<AdminActionResult> {
  const { supabase } = await requirePermission("content:write");
  const id = formString(formData, "id").trim();
  const deliverables = formJsonArray(formData, "deliverables");
  // Service FAQs live in the faqs table (CMS v2); the old column is kept as is.
  const faqs = formData.has("faqs") ? formJsonArray(formData, "faqs") : { value: [] as unknown[], error: null as string | null };
  const jsonErrors: Record<string, string[]> = {};

  if (deliverables.error) {
    jsonErrors.deliverables = [deliverables.error];
  }
  if (faqs.error) {
    jsonErrors.faqs = [faqs.error];
  }

  if (id && !uuidSchema.safeParse(id).success) {
    return { ok: false, error: "Invalid service id." };
  }

  const parsed = serviceInputSchema.safeParse({
    slug: formString(formData, "slug"),
    title: formString(formData, "title"),
    blurb: formString(formData, "blurb"),
    intro: formString(formData, "intro"),
    icon: formString(formData, "icon"),
    preview_path: formString(formData, "preview_path"),
    tags: commaList(formString(formData, "tags")),
    deliverables: deliverables.value,
    faqs: faqs.value,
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

  const detail = detailFromForm(formData);
  const { faqs: parsedFaqs, ...rest } = parsed.data as typeof parsed.data & { faqs?: unknown };
  const values = formData.has("faqs") ? { ...rest, faqs: parsedFaqs, detail } : { ...rest, detail };

  if (id) {
    const { data, error } = await supabase
      .from("services")
      .update(values)
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: isMissingColumn(error.code)
          ? "Detail page fields need 20261101000100_media_and_service_detail.sql. Apply it in the Supabase SQL Editor and save again."
          : describeDbError(error),
      };
    }

    if (!data) {
      return {
        ok: false,
        error: "Service not found or you no longer have permission to edit it.",
      };
    }

    revalidateService(id);
    return { ok: true, id };
  }

  const { data, error } = await supabase
    .from("services")
    .insert(values)
    .select("id")
    .single();

  if (error) {
    return {
      ok: false,
      error: isMissingColumn(error.code)
        ? "Detail page fields need 20261101000100_media_and_service_detail.sql. Apply it in the Supabase SQL Editor and save again."
        : describeDbError(error),
    };
  }

  revalidateService(data.id);
  return { ok: true, id: data.id };
}

export async function deleteService(id: string): Promise<AdminActionResult> {
  const { supabase } = await requirePermission("content:write");

  if (!uuidSchema.safeParse(id).success) {
    return { ok: false, error: "Invalid service id." };
  }

  const { data, error } = await supabase
    .from("services")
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
      error: "Service not found or you no longer have permission to delete it.",
    };
  }

  revalidateService(id);
  return { ok: true, id };
}
