import type { Metadata } from "next";
import { requirePagePermission } from "@/lib/auth";
import { AdminPageHeader } from "../_components/admin-ui";
import { CmsCollectionTable } from "../cms/collection-table";
import type { CmsTable } from "../cms/config";

export const metadata: Metadata = {
  title: "Header & Footer",
};

const RETURN_TO = "/admin/header-footer";

// Everything shown in the site header and footer, in one place.
const SECTIONS: {
  table: CmsTable;
  pageKey?: string;
  title: string;
  description: string;
}[] = [
  {
    table: "nav_items",
    title: "Header navigation",
    description: "Links in the site header, in order.",
  },
  {
    table: "footer_links",
    title: "Footer links",
    description: "Page links in the footer columns, in order.",
  },
  {
    table: "footer_social",
    title: "Footer social links",
    description: "Links under Connect (Facebook, LinkedIn, Dribbble, Behance…).",
  },
  {
    table: "page_sections",
    pageKey: "global",
    title: "Header & footer text",
    description:
      "Logo alt text, the header and mobile menu call to action, and the footer's text and style (section key footer-modern).",
  },
];

export default async function HeaderFooterPage() {
  await requirePagePermission("settings:write");

  return (
    <>
      <AdminPageHeader
        kicker="Content"
        title="Header & Footer"
        description="Navigation, links, and text shown at the top and bottom of every page."
      />

      <div className="admin-page-sections">
        {SECTIONS.map((section) => (
          <section className="admin-panel" key={section.table}>
            <div className="admin-panel-header">
              <div>
                <p className="admin-kicker">Header & Footer</p>
                <h2>{section.title}</h2>
                <p className="admin-field-hint">{section.description}</p>
              </div>
            </div>
            <CmsCollectionTable
              table={section.table}
              pageKey={section.pageKey}
              returnTo={RETURN_TO}
            />
          </section>
        ))}
      </div>
    </>
  );
}
