import "server-only";
import { getGlobalSettings } from "@/lib/content/cms";
import { getSiteUrl } from "@/lib/site-url";
import { formatStudioDateTime } from "@/lib/admin/format";

export type InquiryNotification = {
  id: string | null;
  name: string;
  email: string;
  service: string | null;
  budget: string | null;
  message: string;
  createdAt: string;
};

export type NotificationResult = {
  sent: boolean;
  reason: "sent" | "disabled" | "not-configured" | "unsupported" | "provider-error";
  /** Why it was not sent, safe to show to an admin (never contains secrets). */
  detail?: string;
};

/** Which email settings the running server has, for the admin check. Never returns the key. */
export function emailSetupStatus() {
  const provider = envValue("EMAIL_PROVIDER").toLowerCase() || "resend";
  const key = envValue("RESEND_API_KEY");
  const from = senderAddress();
  const fromAddress = from.match(/<([^>]+)>/)?.[1] ?? from;
  return {
    provider,
    apiKeySet: Boolean(key),
    apiKeyLooksRight: key.startsWith("re_"),
    from,
    fromDomain: fromAddress.includes("@") ? fromAddress.split("@").pop()!.toLowerCase() : "",
    fromIsDefault: !envValue("INQUIRY_NOTIFICATION_FROM"),
    inquiryTo: notificationRecipients("inquiry"),
    careersTo: notificationRecipients("careers"),
  };
}

function envValue(name: string): string {
  return process.env[name]?.trim().replace(/^["']|["']$/g, "") ?? "";
}

/** INQUIRY_NOTIFICATION_FROM, or "Drawtiq <hello@<site domain>>" when it is not set. */
export function senderAddress(): string {
  const configured = envValue("INQUIRY_NOTIFICATION_FROM");
  if (configured) return configured;
  const domain = new URL(getSiteUrl()).hostname.replace(/^www\./, "");
  return `Drawtiq <hello@${domain}>`;
}

/**
 * Studio recipients: the environment setting, otherwise the contact email in
 * Admin → General settings (careers: the careers email, then the contact email).
 */
export async function studioRecipients(kind: "inquiry" | "careers"): Promise<string[]> {
  const configured = notificationRecipients(kind);
  if (configured.length) return configured;
  const { data: settings } = await getGlobalSettings();
  const fallback = (kind === "careers" ? settings?.careers_email : "") || settings?.contact_email || "";
  return fallback.trim() ? [fallback.trim()] : [];
}

function formatSubmittedAt(value: string): string {
  return formatStudioDateTime(value);
}

function plainTextBody(inquiry: InquiryNotification): string {
  return [
    "New inquiry from the Drawtiq website",
    "",
    `Name: ${inquiry.name}`,
    `Email: ${inquiry.email}`,
    `Service: ${inquiry.service ?? "Not specified"}`,
    `Budget: ${inquiry.budget ?? "Not specified"}`,
    `Submitted: ${formatSubmittedAt(inquiry.createdAt)}`,
    `Status: new`,
    inquiry.id ? `Inquiry ID: ${inquiry.id}` : null,
    "",
    "Project details:",
    inquiry.message,
    "",
    "Reply directly to this email to contact the sender.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

export type EmailMessage = {
  to: string[];
  subject: string;
  text: string;
  replyTo?: string;
};

/** Studio recipients for a notification kind, from the environment. */
export function notificationRecipients(kind: "inquiry" | "careers"): string[] {
  const value =
    (kind === "careers" ? envValue("CAREERS_NOTIFICATION_TO") : "") ||
    envValue("INQUIRY_NOTIFICATION_TO");
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

/**
 * Send one email through Resend's HTTP API. Best-effort: missing configuration
 * or a provider outage is reported, never thrown, so a stored submission is
 * never turned into an error that invites a duplicate.
 */
export async function sendEmail(message: EmailMessage): Promise<NotificationResult> {
  const provider = envValue("EMAIL_PROVIDER").toLowerCase() || "resend";

  if (provider === "none" || provider === "disabled") {
    return { sent: false, reason: "disabled" };
  }

  // Resend is the only provider: any other value (e.g. a typo such as "rsend")
  // still sends through Resend rather than silently dropping every email.
  if (provider !== "resend") {
    console.warn(`EMAIL_PROVIDER is "${provider.slice(0, 20)}"; sending through Resend.`);
  }

  const apiKey = envValue("RESEND_API_KEY");
  const from = senderAddress();
  const recipients = message.to.map((value) => value.trim()).filter(Boolean);

  if (!apiKey || !from || recipients.length === 0) {
    const missing = [!apiKey && "RESEND_API_KEY", !from && "INQUIRY_NOTIFICATION_FROM", recipients.length === 0 && "a recipient (INQUIRY_NOTIFICATION_TO)"].filter(Boolean).join(", ");
    console.error(`Email skipped: missing ${missing}.`);
    return { sent: false, reason: "not-configured", detail: `Missing setting: ${missing}.` };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
        subject: message.subject,
        text: message.text,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      // Resend explains refusals (e.g. an unverified domain); the text has no secrets.
      const body = (await response.json().catch(() => null)) as { message?: unknown; name?: unknown } | null;
      const why = String(body?.message ?? body?.name ?? "").replace(/\s+/g, " ").slice(0, 300);
      console.error("Email failed:", response.status, why);
      return { sent: false, reason: "provider-error", detail: `Resend refused the email (${response.status})${why ? `: ${why}` : "."}` };
    }

    return { sent: true, reason: "sent" };
  } catch (error) {
    // Never log message bodies or recipient addresses.
    console.error("Email failed:", error instanceof Error ? error.name : "unknown error");
    return { sent: false, reason: "provider-error", detail: "Resend could not be reached (network error or timeout)." };
  } finally {
    clearTimeout(timeout);
  }
}

/** New-inquiry notification to the studio (INQUIRY_NOTIFICATION_TO). */
export async function sendInquiryNotification(
  inquiry: InquiryNotification
): Promise<NotificationResult> {
  return sendEmail({
    to: await studioRecipients("inquiry"),
    replyTo: inquiry.email,
    subject: `New Drawtiq inquiry — ${inquiry.service ?? "General"}`,
    text: plainTextBody(inquiry),
  });
}

/** Confirmation to the person who sent the contact form. */
export async function sendInquiryConfirmation(
  inquiry: Pick<InquiryNotification, "name" | "email" | "message">
): Promise<NotificationResult> {
  const studio = (await studioRecipients("inquiry"))[0];
  return sendEmail({
    to: [inquiry.email],
    ...(studio ? { replyTo: studio } : {}),
    subject: "We received your message — Drawtiq",
    text: [
      `Hi ${inquiry.name},`,
      "",
      "This mail has been sent successfully. We will contact you as soon as possible.",
      "",
      "Your message:",
      inquiry.message,
      "",
      "— The Drawtiq team",
    ].join("\n"),
  });
}
