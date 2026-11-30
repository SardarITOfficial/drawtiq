import type { Metadata } from "next";
import { EmailCheck } from "./email-check";
import { emailSetupStatus } from "@/lib/email/notify";
import { getSiteUrl } from "@/lib/site-url";
import Link from "next/link";
import { AdminPageHeader } from "../_components/admin-ui";
import { CmsCollectionTable } from "../cms/collection-table";
import type { CmsTable } from "../cms/config";

export const metadata: Metadata = {
  title: "Site settings",
};

const RETURN_TO = "/admin/settings";

// Only global configuration. Page content lives under Website pages.
const SETTINGS: {
  table: CmsTable;
  pageKey?: string;
  title: string;
  description: string;
}[] = [
  {
    table: "global_settings",
    title: "General",
    description:
      "Site name, public and careers email, footer copy and default SEO. Logos are edited in Header & Footer → Header, logos and copyright.",
  },
];

export default function SiteSettingsPage() {
  return (
    <>
      <AdminPageHeader
        kicker="Site settings"
        title="Site settings"
        description="Settings shared by every page. Logos, header and footer text are in Header & Footer."
      />

      <Link className="admin-panel admin-record-link admin-settings-theme-link" href="/admin/settings/theme">
        <strong>Theme & colors →</strong>
        <span>Primary, background, text, white, and black colors used across the public site.</span>
      </Link>

      <div className="admin-page-sections">
        <section className="admin-panel">
          <div className="admin-panel-header">
            <div>
              <p className="admin-kicker">Settings</p>
              <h2>Email delivery</h2>
              <p className="admin-field-hint">Contact-form notifications, visitor confirmations and job-application emails are sent through Resend.</p>
            </div>
          </div>
          <EmailCheck status={emailSetupStatus()} siteDomain={new URL(getSiteUrl()).hostname.replace(/^www./, "")} />
        </section>
        {SETTINGS.map((setting) => (
          <section className="admin-panel" key={setting.table}>
            <div className="admin-panel-header">
              <div>
                <p className="admin-kicker">Settings</p>
                <h2>{setting.title}</h2>
                <p className="admin-field-hint">{setting.description}</p>
              </div>
            </div>
            <CmsCollectionTable
              table={setting.table}
              pageKey={setting.pageKey}
              returnTo={RETURN_TO}
            />
          </section>
        ))}
      </div>
    </>
  );
}
