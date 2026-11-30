"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { sanitizeHeadingMarkup } from "@/lib/admin/heading";
import { PUBLIC_CONTENT_TAG } from "@/lib/content/cache";
import { describeDbError } from "@/lib/admin/errors";
import type { AdminActionResult } from "@/lib/admin/action-result";
import {
  formJsonArray,
  formJsonObject,
  formString,
  mergeFieldErrors,
  zodFieldErrors,
} from "@/lib/admin/form-data";
import { postInputSchema, uuidSchema } from "@/lib/validation/content";

function revalidatePost(id?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  revalidatePath("/insights");
  revalidatePath("/insights/[slug]", "page");
  revalidateTag(PUBLIC_CONTENT_TAG);
  if (id) {
    revalidatePath(`/admin/posts/${id}`);
  }
}

/** An uploaded image address or a site path; anything else is dropped. */
function cleanImagePath(value: string) {
  const path = value.trim().slice(0, 500);
  return /^https:\/\//i.test(path) || (path.startsWith("/") && !path.startsWith("//")) ? path : null;
}

export async function savePost(
  formData: FormData
): Promise<AdminActionResult> {
  const { supabase } = await requirePermission("content:write");
  const id = formString(formData, "id").trim();
  // The card headline arrives as heading markup; only <br />, <em> and the
  // outline span survive, exactly what the site renders.
  const display = formData.has("display_html")
    ? { value: { html: sanitizeHeadingMarkup(formString(formData, "display_html")) } as Record<string, unknown>, error: null as string | null }
    : formJsonObject(formData, "display");
  const body = formJsonArray(formData, "body");
  const jsonErrors: Record<string, string[]> = {};

  if (display.error) {
    jsonErrors.display = [display.error];
  }
  if (body.error) {
    jsonErrors.body = [body.error];
  }

  if (id && !uuidSchema.safeParse(id).success) {
    return { ok: false, error: "Invalid blog post id." };
  }

  const parsed = postInputSchema.safeParse({
    slug: formString(formData, "slug"),
    title: formString(formData, "title"),
    excerpt: formString(formData, "excerpt"),
    category: formString(formData, "category"),
    read_time: formString(formData, "read_time"),
    visual: formString(formData, "visual"),
    label: formString(formData, "label"),
    display: display.value,
    body: body.value,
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

  const record = {
    ...parsed.data,
    ...(formData.has("cover_image_path") ? { cover_image_path: cleanImagePath(formString(formData, "cover_image_path")) } : {}),
  };

  if (id) {
    const { data, error } = await supabase
      .from("blog_posts")
      .update(record)
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      return { ok: false, error: describeDbError(error) };
    }

    if (!data) {
      return {
        ok: false,
        error: "Blog post not found or you no longer have permission to edit it.",
      };
    }

    revalidatePost(id);
    return { ok: true, id };
  }

  const { data, error } = await supabase
    .from("blog_posts")
    .insert(record)
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: describeDbError(error) };
  }

  revalidatePost(data.id);
  return { ok: true, id: data.id };
}

export async function deletePost(id: string): Promise<AdminActionResult> {
  const { supabase } = await requirePermission("content:write");

  if (!uuidSchema.safeParse(id).success) {
    return { ok: false, error: "Invalid blog post id." };
  }

  const { data, error } = await supabase
    .from("blog_posts")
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
      error: "Blog post not found or you no longer have permission to delete it.",
    };
  }

  revalidatePost(id);
  return { ok: true, id };
}
