"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

type FieldErrors = Partial<Record<string, string[]>>;

const URL_FIELDS = ["portfolio_url", "linkedin_url", "resume_url"] as const;

/**
 * Job application form. Posts JSON to /api/careers/apply; the server validates
 * again, stores the application, and emails the studio and the applicant.
 * Uses the contact form's styles so it matches the site.
 */
export function ApplicationForm({ roleSlug, roleTitle }: { roleSlug: string; roleTitle: string }) {
  const loadedAt = useRef(Date.now());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [sent, setSent] = useState<{ emailed: boolean } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const payload: Record<string, unknown> = { role: roleSlug, elapsedMs: Date.now() - loadedAt.current };
    for (const key of ["name", "email", "phone", "location", "cover_letter", "website", ...URL_FIELDS]) {
      payload[key] = String(data.get(key) ?? "");
    }
    payload.consent = data.get("consent") === "on";

    setPending(true);
    setError(null);
    setFieldErrors({});

    try {
      const response = await fetch("/api/careers/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);

      if (response.ok && result?.ok) {
        setSent({ emailed: Boolean(result.emailed) });
        form.reset();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      setFieldErrors(result?.fields ?? {});
      setError(result?.error ?? "We could not send your application. Please try again.");
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="contact-form-page application-sent" role="status" aria-live="polite">
        <div className="form-heading">
          <span className="mono">Application received</span>
          <span>{roleTitle}</span>
        </div>
        <h2>Thank you. Your application is with us.</h2>
        <p>
          {sent.emailed
            ? "We have sent a confirmation to your email. A real person reads every application, and we will be in touch about next steps."
            : "A real person reads every application, and we will be in touch about next steps."}
        </p>
        <Link href="/careers#open-roles" className="text-link">
          See other open roles <span>↗</span>
        </Link>
      </div>
    );
  }

  const fieldError = (name: string) =>
    fieldErrors[name]?.[0] ? <span className="field-error" role="alert">{fieldErrors[name]?.[0]}</span> : null;

  return (
    <form className="contact-form-page" id="application-form" onSubmit={handleSubmit} noValidate={false}>
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: "1px", height: "1px", overflow: "hidden" }}>
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="form-heading">
        <span className="mono">Application</span>
        <span>{roleTitle}</span>
      </div>

      <div className="form-two">
        <label>Full name *
          <input name="name" autoComplete="name" required maxLength={120} placeholder="Your name" />
          {fieldError("name")}
        </label>
        <label>Email *
          <input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" />
          {fieldError("email")}
        </label>
      </div>
      <div className="form-two">
        <label>Phone
          <input name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder="Optional" />
          {fieldError("phone")}
        </label>
        <label>Location
          <input name="location" autoComplete="address-level2" maxLength={120} placeholder="City, country" />
          {fieldError("location")}
        </label>
      </div>
      <div className="form-two">
        <label>Portfolio link *
          <input name="portfolio_url" type="url" required maxLength={500} placeholder="https://" />
          {fieldError("portfolio_url")}
        </label>
        <label>LinkedIn
          <input name="linkedin_url" type="url" maxLength={500} placeholder="https://linkedin.com/in/…" />
          {fieldError("linkedin_url")}
        </label>
      </div>
      <label>CV / résumé link
        <input name="resume_url" type="url" maxLength={500} placeholder="Google Drive, Dropbox, or similar (optional)" />
        {fieldError("resume_url")}
      </label>
      <label>Why this role? *
        <textarea name="cover_letter" rows={6} required minLength={20} maxLength={6000} placeholder="A short note about you and the work you are proud of." />
        {fieldError("cover_letter")}
      </label>
      <label className="application-consent">
        <input type="checkbox" name="consent" required />
        <span>I agree that Drawtiq may store these details to review my application.</span>
      </label>
      {fieldError("consent")}

      <button className="button button-accent form-submit" type="submit" disabled={pending} aria-busy={pending || undefined}>
        {pending ? "Sending…" : <>Send application <span>↗</span></>}
      </button>
      <p className="form-hint" role="status" aria-live="polite">
        {error ?? "We reply to every application. Your details are only used for hiring."}
      </p>
    </form>
  );
}
