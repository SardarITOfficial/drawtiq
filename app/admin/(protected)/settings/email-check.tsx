"use client";

import { useState, useTransition } from "react";
import { sendTestEmailAction } from "./email-actions";

type Status = {
  provider: string;
  apiKeySet: boolean;
  apiKeyLooksRight: boolean;
  from: string;
  fromIsDefault: boolean;
  fromDomain: string;
  inquiryTo: string[];
  careersTo: string[];
};

function Row({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <li className={`admin-email-row ${ok ? "is-ok" : "is-bad"}`}>
      <span aria-hidden="true">{ok ? "✓" : "✕"}</span>
      <strong>{label}</strong>
      <span>{value}</span>
    </li>
  );
}

/** Email settings as the live server sees them, and a test send. */
export function EmailCheck({ status, siteDomain }: { status: Status; siteDomain: string }) {
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const fromOk = Boolean(status.from) && status.fromDomain === siteDomain;

  return (
    <div className="admin-email-check">
      <ul className="admin-email-rows">
        <Row ok={status.provider === "resend"} label="EMAIL_PROVIDER" value={status.provider === "resend" ? "resend" : `${status.provider} (should be resend; Resend is used anyway)`} />
        <Row
          ok={status.apiKeySet && status.apiKeyLooksRight}
          label="RESEND_API_KEY"
          value={!status.apiKeySet ? "Missing" : status.apiKeyLooksRight ? "Set" : "Set, but it does not start with re_"}
        />
        <Row
          ok={fromOk}
          label="INQUIRY_NOTIFICATION_FROM"
          value={fromOk ? `${status.from}${status.fromIsDefault ? " (default, not set in Hostinger)" : ""}` : `${status.from} (must be an @${siteDomain} address)`}
        />
        <Row ok label="INQUIRY_NOTIFICATION_TO" value={status.inquiryTo.join(", ") || "Not set (uses the contact email in General settings)"} />
        <Row ok label="CAREERS_NOTIFICATION_TO" value={status.careersTo.join(", ") || "Not set (uses the inquiry inbox)"} />
      </ul>
      <p className="admin-field-hint">
        These are the values the live site is running with. After changing them in Hostinger, redeploy before testing.
      </p>
      <button
        type="button"
        className="admin-button"
        disabled={pending}
        onClick={() => start(async () => setResult(await sendTestEmailAction()))}
      >
        {pending ? "Sending…" : "Send test email"}
      </button>
      {result ? (
        <p className={result.ok ? "admin-inline-success" : "admin-field-error"} role="status">
          {result.message}
        </p>
      ) : null}
    </div>
  );
}
