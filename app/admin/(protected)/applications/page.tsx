import type { Metadata } from "next";
import Link from "next/link";
import { listApplications } from "@/lib/admin/applications";
import { formatAdminDateTime, truncate } from "@/lib/admin/format";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusBadge,
} from "../_components/admin-ui";

export const metadata: Metadata = {
  title: "Applications",
};

const filters = [
  { value: "", label: "All" },
  { value: "new", label: "New" },
  { value: "reviewing", label: "Reviewing" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "hired", label: "Hired" },
  { value: "rejected", label: "Rejected" },
  { value: "archived", label: "Archived" },
];

type PageProps = {
  searchParams?: Promise<{ status?: string }>;
};

export default async function AdminApplicationsPage(props: PageProps) {
  const searchParams = await props.searchParams;
  const status = searchParams?.status ?? "";
  const result = await listApplications(status || undefined);

  return (
    <>
      <AdminPageHeader
        kicker="Inbox / Careers"
        title="Applications"
        description="Job applications sent from the careers pages. The studio and the applicant both get an email when one arrives."
        actions={
          <Link className="admin-button admin-button-secondary" href="/admin/cms/careers_roles">
            Manage jobs
          </Link>
        }
      />

      <div className="admin-filter-row" role="group" aria-label="Filter applications">
        {filters.map((filter) => {
          const href = filter.value ? `/admin/applications?status=${filter.value}` : "/admin/applications";
          const active = status === filter.value;
          return (
            <Link
              key={filter.label}
              aria-current={active ? "page" : undefined}
              className={`admin-filter-link${active ? " is-active" : ""}`}
              href={href}
            >
              {filter.label}
            </Link>
          );
        })}
      </div>

      {!result.ok ? (
        <AdminErrorState title="Applications could not load" message={result.error} />
      ) : result.data.length === 0 ? (
        <AdminEmptyState
          title={status ? "No applications with this status" : "No applications yet"}
          description={
            status
              ? "Try another filter or view all applications."
              : "Applications submitted from a job page will appear here."
          }
          action={
            status ? (
              <Link className="admin-button admin-button-secondary" href="/admin/applications">
                View all applications
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Applicant</th>
                <th>Role</th>
                <th>Status</th>
                <th>Received</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {result.data.map((application) => (
                <tr key={application.id}>
                  <td>
                    <Link className="admin-record-link" href={`/admin/applications/${application.id}`}>
                      <strong>{application.name}</strong>
                      <span>{application.email}</span>
                    </Link>
                    <span className="admin-table-preview">{truncate(application.cover_letter, 100)}</span>
                  </td>
                  <td>
                    <span>{application.role_title}</span>
                    {application.location ? <span className="admin-table-subtle">{application.location}</span> : null}
                  </td>
                  <td>
                    <AdminStatusBadge status={application.status} />
                  </td>
                  <td>{formatAdminDateTime(application.created_at)}</td>
                  <td>
                    <Link className="admin-text-link" href={`/admin/applications/${application.id}`}>
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
