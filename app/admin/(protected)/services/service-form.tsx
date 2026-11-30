"use client";

import type { AdminService } from "@/lib/admin/types";
import type { AdminFormField } from "@/lib/admin/form-types";
import { seoText } from "@/lib/admin/seo";
import { fallbackServiceDetails } from "@/lib/content/fallback-services";
import { AdminRecordForm } from "../_components/admin-record-form";
import { deleteService, saveService } from "./actions";

type ServiceDetail = {
  number?: string;
  heroTitle?: string;
  explore?: { label?: string; href?: string };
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
  // Built-in copy shown in grey as an example only; it is never saved.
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
      label: "Short description (service list)",
      type: "text",
      defaultValue: initial?.blurb ?? "",
      hint: "One line under the service name on the homepage and the services page.",
      fullWidth: true,
    },
    {
      name: "intro",
      label: "Detail page intro",
      type: "textarea",
      rows: 4,
      defaultValue: initial?.intro ?? "",
      hint: "The paragraph under the title on the service page.",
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
      hint: "Everything on this service's own page. An empty field hides that element on the page.",
    },
    {
      name: "detail_hero_title",
      label: "Page title",
      type: "text",
      defaultValue: detail.heroTitle ?? "",
      fullWidth: true,
      hint: "The large heading at the top of the service page.",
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
    {
      name: "detail_explore_label",
      label: "Link under the intro: label",
      type: "text",
      defaultValue: detail.explore?.label ?? "",
    },
    {
      name: "detail_explore_href",
      label: "Link under the intro: link",
      type: "text",
      defaultValue: detail.explore?.href ?? "",
      mono: true,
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
      label: "What's included (deliverables)",
      type: "repeater",
      itemLabel: "deliverable",
      itemFields: [
        { name: "title", label: "Title", kind: "text" },
        { name: "description", label: "Description", kind: "textarea" },
      ],
      defaultValue: JSON.stringify(
        (Array.isArray(initial?.deliverables) ? initial.deliverables : []).map((item: unknown) => {
          const d = (item && typeof item === "object" ? item : { title: String(item ?? "") }) as Record<string, unknown>;
          return { title: String(d.title ?? d.name ?? d.label ?? ""), description: String(d.description ?? d.body ?? "") };
        })
      ),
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
