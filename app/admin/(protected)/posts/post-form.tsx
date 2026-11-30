"use client";

import type { AdminPost } from "@/lib/admin/types";
import type { AdminFormField } from "@/lib/admin/form-types";
import { seoText } from "@/lib/admin/seo";
import { AdminRecordForm } from "../_components/admin-record-form";
import { deletePost, savePost } from "./actions";

/** The card headline markup stored in blog_posts.display ({ html }). */
function displayHtml(display: unknown): string {
  if (typeof display === "string") return display;
  if (display && typeof display === "object") {
    const record = display as Record<string, unknown>;
    return String(record.html ?? record.markup ?? "");
  }
  return "";
}

export function PostForm({
  initial,
  saved = false,
  cmsVersion = 0,
}: {
  initial?: AdminPost;
  saved?: boolean;
  /** CMS level 4 adds the card thumbnail. */
  cmsVersion?: number;
}) {
  const fields: AdminFormField[] = [
    {
      name: "title",
      label: "Title",
      type: "text",
      required: true,
      defaultValue: initial?.title ?? "",
      placeholder: "Clarity is a feature, not a finishing touch.",
    },
    {
      name: "slug",
      label: "Slug",
      type: "text",
      required: true,
      defaultValue: initial?.slug ?? "",
      placeholder: "clarity-is-a-feature",
      hint: "Lowercase letters, numbers, and hyphens.",
      mono: true,
    },
    {
      name: "excerpt",
      label: "Excerpt",
      type: "textarea",
      rows: 4,
      defaultValue: initial?.excerpt ?? "",
      fullWidth: true,
    },
    {
      name: "category",
      label: "Category",
      type: "text",
      defaultValue: initial?.category ?? "",
      placeholder: "Design principles",
    },
    {
      name: "read_time",
      label: "Read time",
      type: "text",
      defaultValue: initial?.read_time ?? "",
      placeholder: "5 min read",
    },
    {
      name: "visual",
      label: "Visual treatment",
      type: "select",
      defaultValue: initial?.visual ?? "one",
      options: [
        { value: "one", label: "One" },
        { value: "two", label: "Two" },
        { value: "three", label: "Three" },
        { value: "four", label: "Four" },
        { value: "five", label: "Five" },
      ],
    },
    {
      name: "label",
      label: "Label",
      type: "text",
      defaultValue: initial?.label ?? "",
      placeholder: "FIELD NOTES / 001",
    },
    ...(cmsVersion >= 4
      ? [{
          name: "cover_image_path",
          label: "Card thumbnail",
          type: "image" as const,
          folder: "posts",
          defaultValue: (initial as (AdminPost & { cover_image_path?: string | null }) | undefined)?.cover_image_path ?? "",
          hint: "Shown on the blog cards and when the post is shared. Landscape, about 1200 × 750 px. Empty keeps the colour artwork.",
          fullWidth: true,
        }]
      : []),
    {
      name: "display_html",
      label: "Card headline",
      type: "richHeading",
      defaultValue: displayHtml(initial?.display),
      hint: "The large text on the article card. Each line can highlight a few words in italic.",
      fullWidth: true,
    },
    {
      name: "body",
      label: "Article",
      type: "blocks",
      defaultValue: JSON.stringify(Array.isArray(initial?.body) ? initial.body : []),
      hint: "Paragraphs, sub-headings, quotes and bulleted lists, in reading order.",
      fullWidth: true,
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      required: true,
      defaultValue: initial?.status ?? "draft",
      options: [
        { value: "draft", label: "Draft" },
        { value: "published", label: "Published" },
        { value: "archived", label: "Archived" },
      ],
    },
    {
      name: "sort_order",
      label: "Sort order",
      type: "number",
      required: true,
      defaultValue: initial?.sort_order ?? 0,
      hint: "Lower numbers appear first.",
    },
    {
      name: "seo_title",
      label: "SEO title",
      type: "text",
      defaultValue: initial?.seo_title || "",
      fullWidth: true,
    },
    {
      name: "seo_description",
      label: "SEO description",
      type: "textarea",
      rows: 3,
      defaultValue: initial?.seo_description || (initial ? seoText(initial.excerpt || "") : ""),
      fullWidth: true,
    },
  ];

  return (
    <AdminRecordForm
      action={savePost}
      deleteAction={deletePost}
      fields={fields}
      mode={initial ? "edit" : "create"}
      recordId={initial?.id}
      itemLabel="blog post"
      listHref="/admin/posts"
      editHrefTemplate="/admin/posts/[id]"
      saved={saved}
    />
  );
}
