import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isCmsV2 } from "@/lib/content/cms-version";
import { AdminPageHeader } from "../_components/admin-ui";
import { CmsCollectionTable } from "../cms/collection-table";

export const metadata: Metadata = { title: "FAQs" };

/**
 * Every FAQ on the site in one place: one list per page that shows FAQs.
 * Each FAQ has a question, answer, order, visibility and the page it belongs to.
 */
export default async function FaqsPage() {
  const v2 = await isCmsV2();
  const supabase = await createSupabaseServerClient();
  const { data: services } = await supabase.from("services").select("id, title, slug").order("sort_order", { ascending: true });
  const groups = [
    { key: "pricing", title: "Pricing page", filter: { column: "page_key", value: "pricing" } },
    { key: "careers", title: "Careers page", filter: { column: "page_key", value: "careers" } },
    ...(services ?? []).map((service: { id: string; title: string }) => ({
      key: service.id,
      title: `Service page · ${service.title}`,
      filter: { column: "service_id", value: service.id },
    })),
  ];

  return (
    <>
      <AdminPageHeader
        kicker="Site-wide"
        title="FAQs"
        description="All questions and answers on the site, grouped by the page they appear on. A page with no visible FAQs hides its FAQ section."
      />
      {!v2 ? (
        <div className="admin-alert admin-alert-error" role="status">
          FAQs are managed here once the content database update (Migration A) is active.
        </div>
      ) : (
        <div className="admin-page-sections">
          {groups.map((group) => (
            <section className="admin-panel" key={group.key}>
              <div className="admin-panel-header">
                <div>
                  <p className="admin-kicker">Shown on</p>
                  <h2>{group.title}</h2>
                </div>
              </div>
              <CmsCollectionTable table="faqs" filter={group.filter} returnTo="/admin/faqs" />
            </section>
          ))}
        </div>
      )}
    </>
  );
}
