import type { Metadata } from "next";
import Link from "next/link";
import { getApplication } from "@/lib/admin/applications";
import { formatAdminDateTime } from "@/lib/admin/format";
import { getAdminSession } from "@/lib/auth";
import { hasPermission } from "@/lib/auth/roles";
import {
  AdminBackLink,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusBadge,
} from "../../_components/admin-ui";
import { ApplicationStatusForm } from "../status-form";

export const metadata: Metadata = {
  title: "Application",
};

type PageProps = {
  params: Promise<{ id: string }>;
};

function ExternalLink({ href }: { href: string | null }) {
  if (!href) return <>Not provided</>;
  return (
    <a className="admin-text-link" href={href} rel="noopener noreferrer nofollow" target="_blank">
      {href.replace(/^https?:\/\//, "")}
    </a>
  );
}

export default async function AdminApplicationPage(props: PageProps) {
  const params = await props.params;
  const [result, session] = await Promise.all([getApplication(params.id), getAdminSession()]);

  if (!result.ok) {
    return (
      <>
        <AdminBackLink href="/admin/applications">Applications</AdminBackLink>
        <AdminErrorState title="Application could not load" message={result.error} />
      </>
    );
  }

  const application = result.data;

  return (
    <>
      <AdminBackLink href="/admin/applications">Applications</AdminBackLink>
      <AdminPageHeader
        kicker={`Careers / ${application.role_title}`}
        title={application.name}
        description={`Applied ${formatAdminDateTime(application.created_at)}`}
        actions={<AdminStatusBadge status={application.status} />}
      />

      <div className="admin-inquiry-layout">
        <section className="admin-panel admin-inquiry-message">
          <div className="admin-panel-header">
            <div>
              <p className="admin-kicker">Cover note</p>
              <h2>Why this role</h2>
            </div>
          </div>
          <p className="admin-inquiry-body">{application.cover_letter}</p>
        </section>

        <aside className="admin-panel admin-inquiry-side">
          <div className="admin-panel-header">
            <div>
              <p className="admin-kicker">Applicant</p>
              <h2>Details</h2>
            </div>
          </div>

          <dl className="admin-meta-list">
            <div>
              <dt>Role</dt>
              <dd>
                <Link className="admin-text-link" href={`/careers/${application.role_slug}`} target="_blank" rel="noopener noreferrer">
                  {application.role_title}
                </Link>
              </dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                <a className="admin-text-link" href={`mailto:${application.email}`}>
                  {application.email}
                </a>
              </dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{application.phone || "Not provided"}</dd>
            </div>
            <div>
              <dt>Location</dt>
              <dd>{application.location || "Not provided"}</dd>
            </div>
            <div>
              <dt>Portfolio</dt>
              <dd><ExternalLink href={application.portfolio_url} /></dd>
            </div>
            <div>
              <dt>LinkedIn</dt>
              <dd><ExternalLink href={application.linkedin_url} /></dd>
            </div>
            <div>
              <dt>CV</dt>
              <dd><ExternalLink href={application.resume_url} /></dd>
            </div>
            <div>
              <dt>Received</dt>
              <dd>{formatAdminDateTime(application.created_at)}</dd>
            </div>
          </dl>

          <div className="admin-divider" />

          {session.admin && hasPermission(session.admin.role, "inquiries:write") ? (
            <ApplicationStatusForm id={application.id} status={application.status} />
          ) : (
            <p className="admin-field-hint">Your role has read-only access to applications.</p>
          )}

          <p className="admin-field-hint">Updating the status does not email the applicant.</p>
        </aside>
      </div>

      <p className="admin-detail-footer">
        <Link className="admin-text-link" href="/admin/applications">
          Return to all applications
        </Link>
      </p>
    </>
  );
}
