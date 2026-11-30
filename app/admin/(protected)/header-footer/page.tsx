import type { Metadata } from "next";
import Link from "next/link";
import { getAdminSession, requirePagePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/auth/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PAGE_SECTIONS } from "@/lib/admin/section-fields";
import { AdminPageHeader } from "../_components/admin-ui";
import { CmsCollectionTable } from "../cms/collection-table";
import type { CmsTable } from "../cms/config";

export const metadata: Metadata = {
  title: "Header & Footer",
};

const RETURN_TO = "/admin/header-footer";

// Link lists are site settings (Admin and Super Admin), as before.
const LINK_LISTS: { table: CmsTable; title: string; description: string }[] = [
  { table: "nav_items", title: "Header navigation", description: "Links in the site header, in order." },
  { table: "footer_links", title: "Footer links", description: "Page links in the two footer columns, in order." },
  { table: "footer_social", title: "Footer social links", description: "Links under the social column (web addresses only)." },
];

/**
 * Header and footer of every page. Text, logos and the footer copy are page
 * content (Editors and Admins, as before); the link lists stay settings
 * (Admins only) and are read-only for Editors.
 */
export default async function HeaderFooterPage() {
  await requirePagePermission("content:write");
  const session = await getAdminSession();
  const canEditLinks = Boolean(session.admin && hasPermission(session.admin.role, "settings:write"));

  const supabase = await createSupabaseServerClient();
  const defs = PAGE_SECTIONS["header-footer"];
  const { data: rows } = await supabase
    .from("page_sections")
    .select("id, section_key")
    .eq("page_key", "global")
    .in("section_key", defs.map((d) => d.key));
  const idFor = (key: string) => (rows ?? []).find((r: { section_key: string }) => r.section_key === key)?.id as string | undefined;

  const readOnlyLists = canEditLinks
    ? []
    : await Promise.all(
        LINK_LISTS.map(async (list) => {
          const { data } = await supabase.from(list.table).select("label, href, is_visible").order("order_index", { ascending: true });
          return { ...list, rows: (data ?? []) as { label: string; href: string; is_visible: boolean }[] };
        })
      );

  return (
    <>
      <AdminPageHeader
        kicker="Site-wide"
        title="Header & Footer"
        description="Logos, header button, footer text and the link lists shown on every page."
      />
      <div className="admin-page-sections">
        <section className="admin-panel">
          <div className="admin-panel-header">
            <div>
              <p className="admin-kicker">Text and logos</p>
              <h2>Header and footer content</h2>
            </div>
          </div>
          <ol className="admin-section-list">
            {defs.map((def, index) => {
              const id = idFor(def.key);
              return (
                <li className="admin-section-item" key={def.key}>
                  <span className="admin-section-index">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <strong>{def.title}</strong>
                  </div>
                  {id ? (
                    <Link className="admin-button admin-button-secondary" href={`/admin/pages/header-footer/section/page_sections/${id}`}>
                      Edit
                    </Link>
                  ) : (
                    <span className="admin-field-hint">Not set up</span>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="admin-field-hint">
            The footer tagline, bottom line, copyright holder and public email are in{" "}
            {canEditLinks ? <Link className="admin-text-link" href="/admin/settings">General settings</Link> : "General settings (Admins)"}.
          </p>
        </section>

        {canEditLinks
          ? LINK_LISTS.map((list) => (
              <section className="admin-panel" key={list.table}>
                <div className="admin-panel-header">
                  <div>
                    <p className="admin-kicker">Links</p>
                    <h2>{list.title}</h2>
                    <p className="admin-field-hint">{list.description}</p>
                  </div>
                </div>
                <CmsCollectionTable table={list.table} returnTo={RETURN_TO} />
              </section>
            ))
          : readOnlyLists.map((list) => (
              <section className="admin-panel" key={list.table}>
                <div className="admin-panel-header">
                  <div>
                    <p className="admin-kicker">Links · managed by Admins</p>
                    <h2>{list.title}</h2>
                  </div>
                </div>
                <ul className="admin-cms-list">
                  {list.rows.map((row) => (
                    <li key={row.href}>
                      <strong>{row.label}</strong> <span className="admin-field-hint">{row.href}{row.is_visible ? "" : " · hidden"}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
      </div>
    </>
  );
}
