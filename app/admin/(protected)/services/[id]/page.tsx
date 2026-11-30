import type { Metadata } from "next";
import { getService } from "@/lib/admin/data";
import { isCmsV2 } from "@/lib/content/cms-version";
import { AdminBackLink, AdminErrorState, AdminPageHeader } from "../../_components/admin-ui";
import { CmsCollectionTable } from "../../cms/collection-table";
import { ServiceForm } from "../service-form";

export const metadata: Metadata = {
  title: "Edit service",
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ saved?: string }>;
};

/** The four built-in services keep their original addresses; others use /services/<slug>. */
const BUILT_IN_PATHS: Record<string, string> = {
  "ui-ux-design": "/service-ui-ux",
  "graphic-design": "/service-graphic-design",
  "motion-design": "/service-motion-design",
  "video-editing": "/service-video-editing",
};

export default async function EditServicePage(props: PageProps) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const [result, v2] = await Promise.all([getService(params.id), isCmsV2()]);

  if (!result.ok) {
    return (
      <>
        <AdminBackLink href="/admin/services">Services</AdminBackLink>
        <AdminErrorState title="Service could not load" message={result.error} />
      </>
    );
  }

  const pagePath = BUILT_IN_PATHS[result.data.slug] ?? `/services/${result.data.slug}`;
  const returnTo = `/admin/services/${params.id}`;

  return (
    <>
      <AdminBackLink href="/admin/services">Services</AdminBackLink>
      <AdminPageHeader
        kicker="Services"
        title={result.data.title}
        description={`Service page: ${pagePath}`}
        actions={
          <a className="admin-button admin-button-secondary" href={pagePath} target="_blank" rel="noreferrer">
            View page {"\u2197\uFE0E"}
          </a>
        }
      />
      <div className="admin-form-card">
        <ServiceForm initial={result.data} saved={searchParams?.saved === "1"} />
      </div>
      <section className="admin-panel">
        <div className="admin-panel-header">
          <div>
            <p className="admin-kicker">On this service page</p>
            <h2>FAQs</h2>
            <p className="admin-field-hint">Questions and answers on this service&apos;s page, in order. With no visible FAQs the section is hidden.</p>
          </div>
        </div>
        {v2 ? (
          <CmsCollectionTable table="faqs" filter={{ column: "service_id", value: params.id }} returnTo={returnTo} />
        ) : (
          <p className="admin-field-hint">Service FAQs move here once the content database update is active.</p>
        )}
      </section>
    </>
  );
}
