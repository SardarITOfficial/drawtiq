import type { AdminFormField, AdminFormFieldType } from "@/lib/admin/form-types";

export type CmsField = {
  name: string;
  label: string;
  type: AdminFormFieldType;
  required?: boolean;
  hint?: string;
  rows?: number;
  options?: string[];
  json?: boolean;
  num?: boolean;
  bool?: boolean;
  fullWidth?: boolean;
  mono?: boolean;
  placeholder?: string;
  folder?: string;
  /** Stored as a text[]/jsonb array, edited one item per line. */
  lines?: boolean;
  /** Empty input is stored as null (uuid references). */
  nullable?: boolean;
};

const visible: CmsField = { name: "is_visible", label: "Visible", type: "checkbox", bool: true };
const order: CmsField = { name: "order_index", label: "Order", type: "number", num: true, hint: "Lower numbers appear first." };

export const SINGLETON_TABLES = ["global_settings", "contact_settings"] as const;

export const CMS_SCHEMAS: Record<string, CmsField[]> = {
  global_settings: [
    { name: "site_name", label: "Site name", type: "text", required: true, hint: "The studio name, e.g. Drawtiq." },
    { name: "contact_email", label: "Public contact email", type: "email", hint: "Shown in the footer, on the Contact page and used for inquiries." },
    { name: "careers_email", label: "Careers email", type: "email", hint: "Used for every careers and job-page email link." },
    { name: "footer_tagline", label: "Footer tagline", type: "text" },
    { name: "footer_bottom_text", label: "Footer bottom line", type: "text" },
    { name: "copyright_holder", label: "Copyright holder", type: "text" },
    { name: "seo_title", label: "Default SEO title", type: "text", fullWidth: true },
    { name: "seo_description", label: "Default SEO description", type: "textarea", rows: 3, fullWidth: true },
  ],
  nav_items: [
    { name: "label", label: "Label", type: "text", required: true },
    { name: "href", label: "Link", type: "text", required: true, mono: true },
    order,
    visible,
    { name: "is_external", label: "Opens in a new tab", type: "checkbox", bool: true },
  ],
  footer_links: [
    { name: "label", label: "Label", type: "text", required: true },
    { name: "href", label: "Link", type: "text", required: true, mono: true },
    order,
    visible,
  ],
  footer_social: [
    { name: "label", label: "Label", type: "text", required: true },
    { name: "href", label: "Link", type: "text", required: true, mono: true },
    order,
    visible,
  ],
  homepage_sections: [
    { name: "section_key", label: "Section key", type: "text", required: true, mono: true, hint: "hero, trust-strip, work-section, services-section, process-section, studio-section, testimonials, insights-section, contact-section. contact-section content.fieldNames selects which contact_form_fields appear on the homepage." },
    { name: "content", label: "Content JSON", type: "json", json: true, required: true, fullWidth: true, rows: 18 },
    order,
    visible,
  ],
  testimonials: [
    { name: "quote", label: "Quote", type: "textarea", required: true, rows: 4, fullWidth: true },
    { name: "emphasis", label: "Emphasis", type: "text", hint: "Text inside the quote to italicise. Leave blank to emphasise the whole quote." },
    { name: "client_name", label: "Client name", type: "text", placeholder: "Jane Smith" },
    { name: "client_role", label: "Client role & company", type: "text", placeholder: "Founder, Northstar" },
    { name: "avatar_path", label: "Client photo", type: "image", folder: "testimonials", fullWidth: true, hint: "Square photo. Without one, a neutral placeholder is shown." },
    { name: "number", label: "Number", type: "text", hint: "Used only for ordering labels." },
    { name: "label", label: "Short label", type: "text", hint: "Fallback when no client name is set." },
    order,
    visible,
  ],
  about_sections: [
    { name: "section_key", label: "Section key", type: "text", required: true, mono: true, hint: "hero, studio-band, point-of-view, values, team, cta." },
    { name: "content", label: "Content JSON", type: "json", json: true, required: true, fullWidth: true, rows: 16 },
    order,
    visible,
  ],
  about_values: [
    { name: "index_label", label: "Index label", type: "text", required: true, hint: "e.g. 01 / CURIOUS" },
    { name: "title", label: "Title", type: "text", required: true },
    { name: "body", label: "Body", type: "textarea", required: true, rows: 3, fullWidth: true },
    order,
    visible,
  ],
  team_members: [
    { name: "name", label: "Full name", type: "text", hint: "Leave empty to show this row as a discipline card instead of a person." },
    { name: "role", label: "Role / job title", type: "text", required: true },
    { name: "discipline", label: "Discipline", type: "text" },
    { name: "photo_path", label: "Photo", type: "image", folder: "team", fullWidth: true, hint: "Square photo works best. Without one, initials are shown." },
    { name: "bio", label: "Short bio", type: "textarea", rows: 3, fullWidth: true },
    { name: "linkedin_url", label: "LinkedIn link", type: "text", placeholder: "https://linkedin.com/in/…" },
    { name: "website_url", label: "Portfolio / website", type: "text", placeholder: "https://" },
    order,
    visible,
  ],
  careers_roles: [
    { name: "title", label: "Job title", type: "text", required: true },
    { name: "slug", label: "URL slug", type: "text", mono: true, hint: "Job page address: /careers/<slug>. Leave empty to create it from the title." },
    { name: "employment_type", label: "Employment type", type: "text", placeholder: "Full-time" },
    { name: "location", label: "Location", type: "text", placeholder: "Remote (EU/US overlap)" },
    { name: "body", label: "Short summary", type: "textarea", required: true, rows: 3, fullWidth: true, hint: "Shown on the careers list and at the top of the job page." },
    { name: "job_details", label: "Job page content", type: "heading" },
    { name: "description", label: "About the role", type: "textarea", rows: 6, fullWidth: true, hint: "Separate paragraphs with a blank line." },
    { name: "responsibilities", label: "Responsibilities", type: "textarea", rows: 6, fullWidth: true, hint: "One item per line." },
    { name: "requirements", label: "Requirements", type: "textarea", rows: 6, fullWidth: true, hint: "One item per line." },
    { name: "nice_to_have", label: "Nice to have", type: "textarea", rows: 4, fullWidth: true, hint: "One item per line." },
    { name: "publishing", label: "Publishing", type: "heading" },
    { name: "is_open", label: "Accepting applications", type: "checkbox", bool: true },
    order,
    visible,
  ],
  careers_perks: [
    { name: "number", label: "Number", type: "text", required: true },
    { name: "title", label: "Title", type: "text", required: true },
    { name: "body", label: "Body", type: "textarea", required: true, rows: 3, fullWidth: true },
    order,
    visible,
  ],
  careers_process: [
    { name: "number", label: "Number", type: "text", required: true },
    { name: "title", label: "Title", type: "text", required: true },
    { name: "body", label: "Body", type: "textarea", required: true, rows: 3, fullWidth: true },
    order,
    visible,
  ],
  careers_faqs: [
    { name: "question", label: "Question", type: "text", required: true, fullWidth: true },
    { name: "answer", label: "Answer", type: "textarea", required: true, rows: 4, fullWidth: true },
    order,
    visible,
  ],
  pricing_plans: [
    { name: "name", label: "Plan name", type: "text", required: true },
    { name: "tagline", label: "Tagline", type: "text", fullWidth: true },
    { name: "monthly_price", label: "Monthly price", type: "number", num: true },
    { name: "quarterly_price", label: "Quarterly price", type: "number", num: true },
    { name: "cta_label", label: "CTA label", type: "text" },
    { name: "is_featured", label: "Featured plan", type: "checkbox", bool: true },
    order,
    visible,
  ],
  pricing_plan_features: [
    { name: "plan_id", label: "Plan ID", type: "text", required: true, mono: true, hint: "Copy the ID of the pricing plan this feature belongs to." },
    { name: "feature_text", label: "Feature", type: "text", required: true, fullWidth: true },
    order,
  ],
  pricing_addons: [
    { name: "title", label: "Title", type: "text", required: true },
    { name: "price", label: "Price", type: "text", required: true },
    { name: "note", label: "Note", type: "textarea", rows: 2, fullWidth: true },
    order,
    visible,
  ],
  pricing_faqs: [
    { name: "question", label: "Question", type: "text", required: true, fullWidth: true },
    { name: "answer", label: "Answer", type: "textarea", required: true, rows: 4, fullWidth: true },
    order,
    visible,
  ],
  pricing_included_features: [
    { name: "feature_text", label: "Feature", type: "text", required: true, fullWidth: true },
    order,
    visible,
  ],
  pricing_engagement_models: [
    { name: "number", label: "Number", type: "text", required: true },
    { name: "title", label: "Title", type: "text", required: true },
    { name: "body", label: "Body", type: "textarea", required: true, rows: 3, fullWidth: true },
    order,
    visible,
  ],
  contact_settings: [
    { name: "hero_eyebrow", label: "Hero eyebrow", type: "text" },
    { name: "hero_heading", label: "Hero heading", type: "text", fullWidth: true, hint: "Basic HTML such as <br /> and <em> is supported." },
    { name: "hero_lead", label: "Hero lead", type: "textarea", rows: 2, fullWidth: true },
    { name: "copy_eyebrow", label: "Copy eyebrow", type: "text" },
    { name: "copy_heading", label: "Copy heading", type: "text", fullWidth: true },
    { name: "copy_paragraph", label: "Copy paragraph", type: "textarea", rows: 3, fullWidth: true },
    { name: "email_label", label: "Email label", type: "text", hint: "The address itself is the public contact email in General settings." },
    { name: "form_heading", label: "Form heading", type: "text" },
    { name: "form_subheading", label: "Form subheading", type: "text", fullWidth: true },
    { name: "submit_label", label: "Submit label", type: "text" },
    { name: "hint_text", label: "Form hint", type: "textarea", rows: 2, fullWidth: true },
  ],
  contact_form_fields: [
    { name: "field_name", label: "Field name", type: "text", required: true, mono: true },
    { name: "field_label", label: "Label", type: "text", required: true },
    { name: "field_type", label: "Type", type: "select", required: true, options: ["text", "email", "select", "textarea", "file"] },
    { name: "placeholder", label: "Placeholder", type: "text" },
    { name: "options", label: "Choices (one per line)", type: "textarea", rows: 5, lines: true, fullWidth: true, hint: "Used when the type is \"select\"." },
    { name: "is_required", label: "Required", type: "checkbox", bool: true },
    order,
    visible,
  ],
  faqs: [
    { name: "question", label: "Question", type: "text", required: true, fullWidth: true },
    { name: "answer", label: "Answer", type: "textarea", required: true, rows: 5, fullWidth: true },
    { name: "page_key", label: "Shown on", type: "select", required: true, options: ["pricing", "careers", "service"], hint: "Pricing page, Careers page, or a service page." },
    { name: "service_id", label: "Service", type: "select", nullable: true, hint: "Only for service FAQs." },
    order,
    visible,
  ],
  page_sections: [
    { name: "page_key", label: "Page key", type: "text", required: true, mono: true, hint: "homepage, work, services, case-studies, service-details, insights, insights-detail, pricing, careers, careers-role, contact, about, team, design-review, global." },
    { name: "section_key", label: "Section key", type: "text", required: true, mono: true, hint: "homepage/work/services/insights/pricing/careers/contact/about: seo (page metadata) · work: hero, cta, filters · services: hero, note, engagement-panels, list, cta · case-studies/service-details/insights-detail: shared · insights: hero, list, cta · pricing: copy · careers: hero, why, roles, role-open, hiring, faq, cta · contact: next-steps · team: hero, teams, people, cta · careers-role: shared, apply · design-review: hero, tool, cta · global: site, footer-modern, chatbot." },
    { name: "content", label: "Content JSON", type: "json", json: true, required: true, fullWidth: true, rows: 18 },
    order,
    visible,
    { name: "seo_title", label: "Page SEO title", type: "text", fullWidth: true, hint: "Fill on any one visible section for this page." },
    { name: "seo_description", label: "Page SEO description", type: "textarea", rows: 3, fullWidth: true },
  ],
};

export function fieldsFor(table: string, record?: Record<string, unknown>): AdminFormField[] {
  return (CMS_SCHEMAS[table] ?? []).map((field) => ({
    name: field.name,
    label: field.label,
    type: field.type,
    required: field.required,
    hint: field.hint,
    placeholder: field.placeholder,
    rows: field.rows,
    fullWidth: field.fullWidth,
    mono: field.mono,
    folder: field.folder,
    options: field.options?.map((value) => ({ value, label: value })),
    defaultValue:
      field.lines
        ? (Array.isArray(record?.[field.name]) ? (record?.[field.name] as unknown[]).map(String).join("\n") : "")
        : field.json
        ? JSON.stringify(record?.[field.name] ?? (field.name === "content" ? {} : []), null, 2)
        : field.type === "checkbox"
          ? Boolean(record?.[field.name] ?? (field.name === "is_visible" || field.name === "is_required" || field.name === "is_open"))
          : Number.isFinite(record?.[field.name] as number)
            ? (record?.[field.name] as number)
            : String(record?.[field.name] ?? (field.name === "order_index" ? 0 : field.name === "field_type" ? "text" : "")),
  }));
}

/** Singular item name per collection, for "Add …" and "New …" buttons. */
export const CMS_ITEM_LABELS: Record<string, string> = {
  global_settings: "settings",
  nav_items: "navigation link",
  footer_links: "footer link",
  footer_social: "social link",
  homepage_sections: "homepage section",
  testimonials: "testimonial",
  about_sections: "about section",
  about_values: "value",
  team_members: "team member",
  careers_roles: "job",
  careers_perks: "perk",
  careers_process: "hiring step",
  careers_faqs: "FAQ",
  pricing_plans: "plan",
  pricing_plan_features: "plan feature",
  pricing_addons: "add-on",
  pricing_faqs: "FAQ",
  pricing_included_features: "included feature",
  pricing_engagement_models: "engagement model",
  contact_settings: "contact settings",
  contact_form_fields: "form field",
  page_sections: "page section",
  faqs: "FAQ",
};

export function cmsItemLabel(table: string) {
  return CMS_ITEM_LABELS[table] ?? "record";
}

export const CMS_TABLE_LABELS: Record<string, string> = {
  global_settings: "Global settings",
  nav_items: "Navigation",
  footer_links: "Footer links",
  footer_social: "Footer social",
  homepage_sections: "Homepage sections",
  testimonials: "Testimonials",
  about_sections: "About sections",
  about_values: "About values",
  team_members: "Team & disciplines",
  careers_roles: "Careers roles",
  careers_perks: "Careers perks",
  careers_process: "Careers hiring steps",
  careers_faqs: "Careers FAQs",
  pricing_plans: "Pricing plans",
  pricing_plan_features: "Pricing plan features",
  pricing_addons: "Pricing add-ons",
  pricing_faqs: "Pricing FAQs",
  pricing_included_features: "Pricing included features",
  pricing_engagement_models: "Pricing engagement models",
  contact_settings: "Contact settings",
  contact_form_fields: "Contact form fields",
  page_sections: "Page sections",
  faqs: "FAQs",
};

export const CMS_TABLE_DESCRIPTIONS: Record<string, string> = {
  global_settings: "Singleton site name, logo, emails, footer copy, and default SEO. The lowest-ID row is canonical; legacy duplicate rows should be cleaned up separately.",
  nav_items: "Header navigation. Lower order numbers appear first.",
  footer_links: "Footer link lists. Lower order numbers appear first.",
  footer_social: "Footer social and contact links.",
  homepage_sections: "Homepage composition. Visible records render in order; hidden records are omitted while other sections remain. Title and Subtitle override matching Content JSON fields when set.",
  testimonials: "Homepage testimonial carousel items.",
  about_sections: "About page section content such as hero, point of view, values, team, and CTA.",
  about_values: "About page belief cards.",
  team_members: "About page team roles and disciplines.",
  careers_roles: "Open roles shown on the careers page.",
  careers_perks: "Careers page benefits and ways of working.",
  careers_process: "Careers page hiring steps.",
  careers_faqs: "Careers page questions and answers.",
  pricing_plans: "Pricing plans, prices, CTA labels, and featured state.",
  pricing_plan_features: "Features listed inside each pricing plan.",
  pricing_addons: "Pricing page add-on services.",
  pricing_faqs: "Pricing page questions and answers.",
  pricing_included_features: "Features included in every pricing plan.",
  pricing_engagement_models: "Ways to work panels on the pricing page.",
  contact_settings: "Singleton contact page hero, copy, email, and form labels. The lowest-ID row is canonical.",
  contact_form_fields: "Fields rendered in the contact form.",
  faqs: "Every FAQ on the site: Pricing, Careers and each service page.",
  page_sections: "Editorial copy, section labels, and page-level SEO. Hiding a row restores the built-in fallback copy for that section. Case-study, service-detail, and insight-detail SEO comes from each published record.",
};
