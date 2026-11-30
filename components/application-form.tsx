"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

type FieldErrors = Partial<Record<string, string[]>>;

const URL_FIELDS = ["portfolio_url", "linkedin_url", "resume_url"] as const;

/** Every text on the application form, editable in Careers → Application page. */
export type ApplicationFormCopy = {
  heading: string;
  nameLabel: string;
  namePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  phoneLabel: string;
  phonePlaceholder: string;
  locationLabel: string;
  locationPlaceholder: string;
  portfolioLabel: string;
  portfolioPlaceholder: string;
  linkedinLabel: string;
  linkedinPlaceholder: string;
  resumeLabel: string;
  resumePlaceholder: string;
  letterLabel: string;
  letterPlaceholder: string;
  consent: string;
  submitLabel: string;
  sendingLabel: string;
  hint: string;
  sentLabel: string;
  sentHeading: string;
  sentBody: string;
  sentBodyEmailed: string;
  otherRolesLabel: string;
};

/** The text the form has always shown. */
export const APPLICATION_FORM_DEFAULTS: ApplicationFormCopy = {
  heading: "Application",
  nameLabel: "Full name *",
  namePlaceholder: "Your name",
  emailLabel: "Email *",
  emailPlaceholder: "you@example.com",
  phoneLabel: "Phone",
  phonePlaceholder: "Optional",
  locationLabel: "Location",
  locationPlaceholder: "City, country",
  portfolioLabel: "Portfolio link *",
  portfolioPlaceholder: "https://",
  linkedinLabel: "LinkedIn",
  linkedinPlaceholder: "https://linkedin.com/in/…",
  resumeLabel: "CV / résumé link",
  resumePlaceholder: "Google Drive, Dropbox, or similar (optional)",
  letterLabel: "Why this role? *",
  letterPlaceholder: "A short note about you and the work you are proud of.",
  consent: "I agree that Drawtiq may store these details to review my application.",
  submitLabel: "Send application",
  sendingLabel: "Sending…",
  hint: "We reply to every application. Your details are only used for hiring.",
  sentLabel: "Application received",
  sentHeading: "Thank you. Your application is with us.",
  sentBody: "A real person reads every application, and we will be in touch about next steps.",
  sentBodyEmailed: "We have sent a confirmation to your email. A real person reads every application, and we will be in touch about next steps.",
  otherRolesLabel: "See other open roles",
};

/**
 * Job application form. Posts JSON to /api/careers/apply; the server validates
 * again, stores the application, and emails the studio and the applicant.
 * Uses the contact form's styles so it matches the site.
 */
export function ApplicationForm({ roleSlug, roleTitle, copy = APPLICATION_FORM_DEFAULTS }: { roleSlug: string; roleTitle: string; copy?: ApplicationFormCopy }) {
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
          <span className="mono">{copy.sentLabel}</span>
          <span>{roleTitle}</span>
        </div>
        <h2>{copy.sentHeading}</h2>
        <p>
          {sent.emailed
            ? copy.sentBodyEmailed
            : copy.sentBody}
        </p>
        <Link href="/careers#open-roles" className="text-link">
          {copy.otherRolesLabel} <span>{"\u2197\uFE0E"}</span>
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
        <span className="mono">{copy.heading}</span>
        <span>{roleTitle}</span>
      </div>

      <div className="form-two">
        <label>{copy.nameLabel}
          <input name="name" autoComplete="name" required maxLength={120} placeholder={copy.namePlaceholder} />
          {fieldError("name")}
        </label>
        <label>{copy.emailLabel}
          <input name="email" type="email" autoComplete="email" required maxLength={254} placeholder={copy.emailPlaceholder} />
          {fieldError("email")}
        </label>
      </div>
      <div className="form-two">
        <label>{copy.phoneLabel}
          <input name="phone" type="tel" autoComplete="tel" maxLength={40} placeholder={copy.phonePlaceholder} />
          {fieldError("phone")}
        </label>
        <label>{copy.locationLabel}
          <input name="location" autoComplete="address-level2" maxLength={120} placeholder={copy.locationPlaceholder} />
          {fieldError("location")}
        </label>
      </div>
      <div className="form-two">
        <label>{copy.portfolioLabel}
          <input name="portfolio_url" type="url" required maxLength={500} placeholder={copy.portfolioPlaceholder} />
          {fieldError("portfolio_url")}
        </label>
        <label>{copy.linkedinLabel}
          <input name="linkedin_url" type="url" maxLength={500} placeholder={copy.linkedinPlaceholder} />
          {fieldError("linkedin_url")}
        </label>
      </div>
      <label>{copy.resumeLabel}
        <input name="resume_url" type="url" maxLength={500} placeholder={copy.resumePlaceholder} />
        {fieldError("resume_url")}
      </label>
      <label>{copy.letterLabel}
        <textarea name="cover_letter" rows={6} required minLength={20} maxLength={6000} placeholder={copy.letterPlaceholder} />
        {fieldError("cover_letter")}
      </label>
      <label className="application-consent">
        <input type="checkbox" name="consent" required />
        <span>{copy.consent}</span>
      </label>
      {fieldError("consent")}

      <button className="button button-accent form-submit" type="submit" disabled={pending} aria-busy={pending || undefined}>
        {pending ? copy.sendingLabel : <>{copy.submitLabel} <span>{"\u2197\uFE0E"}</span></>}
      </button>
      <p className="form-hint" role="status" aria-live="polite">
        {error ?? copy.hint}
      </p>
    </form>
  );
}
