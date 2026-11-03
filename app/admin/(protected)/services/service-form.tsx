"use client";

import type { AdminService } from "@/lib/admin/types";
import type { AdminFormField } from "@/lib/admin/form-types";
import { seoText } from "@/lib/admin/seo";
import { fallbackServiceDetails } from "@/lib/content/fallback-services";
import { AdminRecordForm } from "../_components/admin-record-form";
import { deleteService, saveService } from "./actions";

type ServiceDetail = {
  number?: string;
  introHeadingPrefix?: string;
  introHeadingEmphasis?: string;
  introParagraphs?: string[];
  sectionLabel?: string;
  imageBackground?: string;
  pair?: Array<{ number?: string; title?: string; body?: string }>;
  cta?: { heading?: string; body?: string; label?: string; href?: string };
};

export function ServiceForm({
  initial,
  saved = false,
}: {
  initial?: AdminService;
  saved?: boolean;
}) {
  const detail = (initial?.detail ?? {}) as ServiceDetail;
  // The built-in copy this service's page shows today, used as placeholders:
  // a blank field keeps it.
  const builtIn = fallbackServiceDetails.find((item) =>
    initial?.slug ? item.serviceSlugs.includes(initial.slug) : false
  );
  const pair = detail.pair ?? [];

  const fields: AdminFormField[] = [
    {
      name: "title",
      label: "Title",
      type: "text",
      required: true,
      defaultValue: initial?.title ?? "",
      placeholder: "UI/UX Design",
    },
    {
      name: "slug",
      label: "Slug",
      type: "text",
      required: true,
      defaultValue: initial?.slug ?? "",
      placeholder: "ui-ux-design",
      hint: "Lowercase letters, numbers, and hyphens. Use ui-ux-design, digital-product-design, brand-identity, graphic-design, motion-design, or video-editing to link the public service page.",
      mono: true,
    },
    {
      name: "blurb",
      label: "Blurb (detail page title)",
      type: "text",
      defaultValue: initial?.blurb ?? "",
      placeholder: builtIn?.heroTitle,
      fullWidth: true,
    },
    {
      name: "intro",
      label: "Intro (detail page lead)",
      type: "textarea",
      rows: 4,
      defaultValue: initial?.intro ?? "",
      placeholder: builtIn?.lead,
      fullWidth: true,
    },
    {
      name: "preview_path",
      label: "Service image",
      type: "image",
      folder: "services",
      defaultValue: initial?.preview_path ?? "",
      hint: "Shown when visitors hover the service in the services list. PNG, JPEG, WebP, or GIF up to 5 MB.",
      fullWidth: true,
    },
    {
      name: "detail_image_background",
      label: "Service image background colour",
      type: "color",
      defaultValue: detail.imageBackground ?? "",
      hint: "Fills the space behind the service image (shows through transparent PNGs). Leave empty for the built-in colour.",
    },
    {
      name: "icon",
      label: "Icon key",
      type: "text",
      defaultValue: initial?.icon ?? "",
      placeholder: "icon-ux",
      mono: true,
    },
    {
      name: "tags",
      label: "Tags",
      type: "text",
      defaultValue: initial?.tags?.join(", ") ?? "",
      hint: "Comma-separated.",
    },

    {
      name: "detail_heading",
      label: "Detail page content",
      type: "heading",
      hint: "Everything on the service's own page. Leave a field blank to keep the current built-in text shown in grey.",
    },
    {
      name: "detail_number",
      label: "Page number",
      type: "text",
      defaultValue: detail.number ?? "",
      placeholder: builtIn?.number ?? "03",
    },
    {
      name: "detail_section_label",
      label: "Section label",
      type: "text",
      defaultValue: detail.sectionLabel ?? "",
      placeholder: builtIn?.sectionLabel,
    },
    {
      name: "detail_intro_heading",
      label: "Intro heading",
      type: "text",
      defaultValue: detail.introHeadingPrefix ?? "",
      placeholder: builtIn?.introHeadingPrefix,
    },
    {
      name: "detail_intro_emphasis",
      label: "Intro heading (italic ending)",
      type: "text",
      defaultValue: detail.introHeadingEmphasis ?? "",
      placeholder: builtIn?.introHeadingEmphasis,
    },
    {
      name: "detail_intro_paragraphs",
      label: "Intro paragraphs",
      type: "textarea",
      rows: 6,
      defaultValue: (detail.introParagraphs ?? []).join("\n\n"),
      placeholder: builtIn?.introParagraphs.join("\n\n"),
      hint: "Separate paragraphs with a blank line.",
      fullWidth: true,
    },
    ...[0, 1].flatMap((index): AdminFormField[] => [
      {
        name: `detail_pair_${index + 1}_number`,
        label: `Feature card ${index + 1}: label`,
        type: "text",
        defaultValue: pair[index]?.number ?? "",
        placeholder: builtIn?.pair[index]?.number,
      },
      {
        name: `detail_pair_${index + 1}_title`,
        label: `Feature card ${index + 1}: title`,
        type: "text",
        defaultValue: pair[index]?.title ?? "",
        placeholder: builtIn?.pair[index]?.title,
      },
      {
        name: `detail_pair_${index + 1}_body`,
        label: `Feature card ${index + 1}: text`,
        type: "textarea",
        rows: 3,
        defaultValue: pair[index]?.body ?? "",
        placeholder: builtIn?.pair[index]?.body,
        fullWidth: true,
      },
    ]),
    {
      name: "detail_cta_heading",
      label: "Closing call to action: heading",
      type: "text",
      defaultValue: detail.cta?.heading ?? "",
      placeholder: builtIn?.cta.heading,
      fullWidth: true,
    },
    {
      name: "detail_cta_body",
      label: "Closing call to action: text",
      type: "text",
      defaultValue: detail.cta?.body ?? "",
      placeholder: builtIn?.cta.body,
      fullWidth: true,
    },
    {
      name: "detail_cta_label",
      label: "Closing call to action: button label",
      type: "text",
      defaultValue: detail.cta?.label ?? "",
      placeholder: builtIn?.cta.label,
    },
    {
      name: "detail_cta_href",
      label: "Closing call to action: button link",
      type: "text",
      defaultValue: detail.cta?.href ?? "",
      placeholder: builtIn?.cta.href,
      mono: true,
    },
    {
      name: "deliverables",
      label: "Deliverables JSON",
      type: "json",
      defaultValue: JSON.stringify(initial?.deliverables ?? [], null, 2),
      hint: "A JSON array of deliverables, for example { \"title\": \"Research\", \"description\": \"...\" }. Empty keeps the built-in list.",
      fullWidth: true,
    },
    {
      name: "faqs",
      label: "FAQs JSON",
      type: "json",
      defaultValue: JSON.stringify(initial?.faqs ?? [], null, 2),
      hint: "A JSON array of FAQ objects, for example { \"question\": \"...\", \"answer\": \"...\" }. Empty keeps the built-in FAQs.",
      fullWidth: true,
    },

    {
      name: "publishing_heading",
      label: "Publishing & SEO",
      type: "heading",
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
      defaultValue: initial?.seo_title || (initial ? initial.blurb || builtIn?.heroTitle || initial.title : ""),
      fullWidth: true,
    },
    {
      name: "seo_description",
      label: "SEO description",
      type: "textarea",
      rows: 3,
      defaultValue: initial?.seo_description || (initial ? seoText(initial.intro || builtIn?.lead || "") : ""),
      fullWidth: true,
    },
  ];

  return (
    <AdminRecordForm
      action={saveService}
      deleteAction={deleteService}
      fields={fields}
      mode={initial ? "edit" : "create"}
      recordId={initial?.id}
      itemLabel="service"
      listHref="/admin/services"
      editHrefTemplate="/admin/services/[id]"
      saved={saved}
    />
  );
}
