import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isCmsV2 } from "@/lib/content/cms-version";
import { PAGE_SECTIONS, type SectionDef } from "@/lib/admin/section-fields";
import { AdminPageHeader } from "../../_components/admin-ui";
import { CmsCollectionTable } from "../../cms/collection-table";
import { CollectionSummary } from "../collection-summary";
import { getWebsitePage } from "../config";
import { SetUpSectionButton } from "../set-up-section-button";

type PageEditorProps = { params: Promise<{ page: string }> };

export async function generateMetadata(props: PageEditorProps): Promise<Metadata> {
  const params = await props.params;
  return { title: getWebsitePage(params.page)?.label ?? "Page" };
}

type SectionRow = { id: string; page_key?: string; section_key: string; is_visible?: boolean };

/** Finds the stored record behind each section of this page. */
async function sectionRows(defs: SectionDef[]) {
  const supabase = await createSupabaseServerClient();
  const tables = [...new Set(defs.map((d) => d.table))];
  const rows = new Map<string, SectionRow>();
  for (const table of tables) {
    const { data } = await supabase.from(table).select("id, section_key, is_visible" + (table === "page_sections" ? ", page_key" : ""));
    for (const row of (data ?? []) as unknown as SectionRow[]) {
      rows.set(`${table}:${row.page_key ?? ""}:${row.section_key}`, row);
    }
  }
  return (def: SectionDef) => rows.get(`${def.table}:${def.pageKey ?? ""}:${def.key}`);
}

/**
 * One public page: its sections in live order, then its own lists, then the
 * content collections it shows. Nothing from other pages appears here.
 * (pages/layout.tsx requires content:write, as before.)
 */
export default async function WebsitePageEditor(props: PageEditorProps) {
  const params = await props.params;
  const page = getWebsitePage(params.page);
  if (!page) notFound();

  const defs = PAGE_SECTIONS[page.key] ?? [];
  const [rowFor, v2] = await Promise.all([sectionRows(defs), isCmsV2()]);
  const returnTo = `/admin/pages/${page.key}`;

  return (
    <>
      <AdminPageHeader
        kicker="Website pages"
        title={page.label}
        description={page.description}
        actions={
          <a className="admin-button admin-button-secondary" href={page.publicHref} target="_blank" rel="noreferrer">
            View page {"\u2197\uFE0E"}
          </a>
        }
      />

      {!v2 ? (
        <div className="admin-alert admin-alert-error" role="status">
          The content database update (Migration A) is not active, so the site still fills empty fields with built-in text.
        </div>
      ) : null}

      <div className="admin-page-sections">
        <section className="admin-panel">
          <div className="admin-panel-header">
            <div>
              <p className="admin-kicker">Page sections</p>
              <h2>In the order they appear on the page</h2>
            </div>
          </div>
          <ol className="admin-section-list">
            {defs.map((def, index) => {
              const row = rowFor(def);
              return (
                <li className="admin-section-item" key={`${def.table}:${def.pageKey ?? ""}:${def.key}`}>
                  <span className="admin-section-index">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <strong>{def.title}</strong>
                    {def.description ? <p>{def.description}</p> : null}
                    {row && row.is_visible === false ? <p>Hidden: this section is not shown on the site.</p> : null}
                  </div>
                  {row ? (
                    <Link className="admin-button admin-button-secondary" href={`/admin/pages/${page.key}/section/${def.table}/${row.id}`}>
                      Edit
                    </Link>
                  ) : def.table === "page_sections" && def.pageKey ? (
                    <SetUpSectionButton page={page.key} pageKey={def.pageKey} sectionKey={def.key} />
                  ) : (
                    <span className="admin-field-hint">Not set up</span>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        {(page.tables ?? []).map((group) => (
          <section className="admin-panel" key={`${group.table}:${group.filter?.value ?? ""}`}>
            <div className="admin-panel-header">
              <div>
                <p className="admin-kicker">On this page</p>
                <h2>{group.title}</h2>
                <p className="admin-field-hint">{group.description}</p>
              </div>
            </div>
            {group.table === "faqs" && !v2 ? (
              <p className="admin-field-hint">FAQs move to this list once the content database update is active.</p>
            ) : (
              <CmsCollectionTable table={group.table} filter={group.filter} returnTo={returnTo} />
            )}
          </section>
        ))}

        {page.collections?.length ? (
          <section className="admin-panel">
            <div className="admin-panel-header">
              <div>
                <p className="admin-kicker">Content shown on this page</p>
                <h2>Edited in their own lists</h2>
              </div>
            </div>
            <ul className="admin-cms-list">
              {page.collections.map((collection) => (
                <li key={collection.table}>
                  <CollectionSummary collection={collection} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <p className="admin-field-hint">Saving updates the public page on its next load. An empty field hides its element on the site.</p>
    </>
  );
}
