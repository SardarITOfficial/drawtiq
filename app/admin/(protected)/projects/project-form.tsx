"use client";

import type { AdminProject } from "@/lib/admin/types";
import type { AdminFormField } from "@/lib/admin/form-types";
import { seoText } from "@/lib/admin/seo";
import { AdminRecordForm } from "../_components/admin-record-form";
import { deleteProject, saveProject } from "./actions";

export function ProjectForm({
  initial,
  saved = false,
  cmsVersion = 0,
}: {
  initial?: AdminProject;
  saved?: boolean;
  /** CMS migration level: 1 adds type/stats/concept, 2 adds the hero line, 3 the external link. */
  cmsVersion?: number;
}) {
  const extra = (initial ?? {}) as AdminProject & { project_type?: string | null; stats?: unknown; is_concept?: boolean; lead?: string | null; external_url?: string | null; external_label?: string | null; content?: unknown };
  const fields: AdminFormField[] = [
    {
      name: "title",
      label: "Title",
      type: "text",
      required: true,
      defaultValue: initial?.title ?? "",
      placeholder: "Northstar Finance",
    },
    {
      name: "slug",
      label: "Slug",
      type: "text",
      required: true,
      defaultValue: initial?.slug ?? "",
      placeholder: "northstar-finance",
      hint: "Lowercase letters, numbers, and hyphens.",
      mono: true,
    },
    {
      name: "category",
      label: "Category",
      type: "text",
      defaultValue: initial?.category ?? "",
      placeholder: "Case study / UI/UX",
      hint: "Include UI/UX, Branding, or Graphic so the public filters group the project correctly.",
    },
    {
      name: "discipline",
      label: "Discipline",
      type: "text",
      defaultValue: initial?.discipline ?? "",
      placeholder: "UI/UX · Product design",
    },
    {
      name: "industry",
      label: "Industry",
      type: "text",
      defaultValue: initial?.industry ?? "",
      placeholder: "Fintech",
    },
    {
      name: "scope",
      label: "Scope",
      type: "text",
      defaultValue: initial?.scope ?? "",
      placeholder: "Product strategy, UX, UI",
    },
    {
      name: "summary",
      label: "Summary",
      type: "textarea",
      rows: 4,
      defaultValue: initial?.summary ?? "",
      hint: "Used as the work card description and the case study lead.",
      fullWidth: true,
    },
    {
      name: "challenge",
      label: "Challenge",
      type: "textarea",
      rows: 6,
      defaultValue: initial?.challenge ?? "",
      fullWidth: true,
    },
    {
      name: "approach",
      label: "Approach",
      type: "textarea",
      rows: 6,
      defaultValue: initial?.approach ?? "",
      fullWidth: true,
    },
    {
      name: "solution",
      label: "Solution",
      type: "textarea",
      rows: 6,
      defaultValue: initial?.solution ?? "",
      fullWidth: true,
    },
    {
      name: "outcome",
      label: "Outcome",
      type: "textarea",
      rows: 6,
      defaultValue: initial?.outcome ?? "",
      fullWidth: true,
    },
    {
      name: "visual_key",
      label: "Visual key",
      type: "text",
      required: true,
      defaultValue: initial?.visual_key ?? "custom",
      hint: "Visual treatment: fintech, bloom, form, orbit, goodkind, field-notes, or custom.",
      mono: true,
    },
    {
      name: "cover_image_path",
      label: "Cover image",
      type: "image",
      folder: "projects",
      defaultValue: initial?.cover_image_path ?? "",
      hint: "Project image (screenshot or mock-up), shown on the project's coloured background on the homepage, Work page and case study. Leave empty to use the built-in image.",
      fullWidth: true,
    },
    {
      name: "background_color",
      label: "Image background colour",
      type: "color",
      defaultValue: initial?.background_color ?? "",
      hint: "The colour behind the project image. Leave empty for the built-in colour.",
    },
    ...(cmsVersion >= 2
      ? [{
          name: "lead",
          label: "Case study hero line",
          type: "textarea" as const,
          rows: 3,
          defaultValue: extra.lead ?? "",
          hint: "The line under the title on the case study. Empty uses the summary.",
          fullWidth: true,
        }]
      : []),
    ...(cmsVersion >= 3
      ? [
          {
            name: "external_label",
            label: "Button text",
            type: "text" as const,
            defaultValue: extra.external_label ?? "",
            placeholder: "View on Behance",
            hint: "Button under the title and description on the case study. Empty hides the button.",
          },
          {
            name: "external_url",
            label: "Button link",
            type: "text" as const,
            defaultValue: extra.external_url ?? "",
            placeholder: "https://www.behance.net/gallery/…",
            hint: "The full project on Behance, Dribbble or another platform. Opens in a new tab.",
          },
        ]
      : []),
    ...(cmsVersion >= 4
      ? [{
          name: "content",
          label: "Project content",
          type: "richText" as const,
          defaultValue: JSON.stringify(extra.content ?? null),
          hint: "Formatted description shown under the main project image, like a Dribbble shot description. Choose headings, size and weight from the toolbar.",
        }]
      : []),
    {
      name: "gallery",
      label: "Gallery",
      type: "gallery",
      folder: "projects",
      defaultValue: JSON.stringify(Array.isArray(initial?.gallery) ? initial.gallery : []),
      hint: "Optional. Shown after the case study content; the layout adapts to the number of images. Click an image on the site to enlarge it.",
    },
    ...(cmsVersion >= 1
      ? [
          { name: "case_study_heading", label: "Case study details", type: "heading" as const },
          {
            name: "project_type",
            label: "Project type",
            type: "text" as const,
            defaultValue: extra.project_type ?? "",
            hint: "Shown as \"Project type\" on the case study. Empty hides it.",
          },
          {
            name: "is_concept",
            label: "Concept project (shows the concept disclaimer)",
            type: "checkbox" as const,
            defaultValue: extra.is_concept ?? false,
          },
          {
            name: "stats",
            label: "Results (up to 4)",
            type: "repeater" as const,
            itemLabel: "result",
            maxItems: 4,
            itemFields: [
              { name: "number", label: "Number", kind: "text" as const },
              { name: "label", label: "Label", kind: "text" as const },
            ],
            defaultValue: JSON.stringify(Array.isArray(extra.stats) ? extra.stats : []),
            hint: "Only this project's own verified results. With none, the results block is hidden.",
          },
        ]
      : []),
    {
      name: "featured",
      label: "Large card on the homepage",
      type: "checkbox",
      defaultValue: initial?.featured ?? false,
      hint: "Which projects appear on the homepage is chosen in Homepage → 01 · Selected work.",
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
      defaultValue: initial?.seo_title || (initial ? `${initial.title} — Case Study` : ""),
      fullWidth: true,
    },
    {
      name: "seo_description",
      label: "SEO description",
      type: "textarea",
      rows: 3,
      defaultValue: initial?.seo_description || (initial ? seoText(`${initial.title}: a case study by Drawtiq. ${initial.summary || ""}`) : ""),
      fullWidth: true,
    },
  ];

  return (
    <AdminRecordForm
      action={saveProject}
      deleteAction={deleteProject}
      fields={fields}
      mode={initial ? "edit" : "create"}
      recordId={initial?.id}
      itemLabel="project"
      listHref="/admin/projects"
      editHrefTemplate="/admin/projects/[id]"
      saved={saved}
    />
  );
}
