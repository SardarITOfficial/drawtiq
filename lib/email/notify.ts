import "server-only";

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
};

function envValue(name: string): string {
  return process.env[name]?.trim() ?? "";
}

function formatSubmittedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toUTCString();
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

  if (provider !== "resend") {
    console.error("Email skipped: unsupported EMAIL_PROVIDER.");
    return { sent: false, reason: "unsupported" };
  }

  const apiKey = envValue("RESEND_API_KEY");
  const from = envValue("INQUIRY_NOTIFICATION_FROM");
  const recipients = message.to.map((value) => value.trim()).filter(Boolean);

  if (!apiKey || !from || recipients.length === 0) {
    return { sent: false, reason: "not-configured" };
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
      console.error("Email failed:", response.status);
      return { sent: false, reason: "provider-error" };
    }

    return { sent: true, reason: "sent" };
  } catch (error) {
    // Never log message bodies or recipient addresses.
    console.error("Email failed:", error instanceof Error ? error.name : "unknown error");
    return { sent: false, reason: "provider-error" };
  } finally {
    clearTimeout(timeout);
  }
}

/** New-inquiry notification to the studio (INQUIRY_NOTIFICATION_TO). */
export async function sendInquiryNotification(
  inquiry: InquiryNotification
): Promise<NotificationResult> {
  return sendEmail({
    to: notificationRecipients("inquiry"),
    replyTo: inquiry.email,
    subject: `New Drawtiq inquiry — ${inquiry.service ?? "General"}`,
    text: plainTextBody(inquiry),
  });
}

/** Confirmation to the person who sent the contact form. */
export async function sendInquiryConfirmation(
  inquiry: Pick<InquiryNotification, "name" | "email" | "message">
): Promise<NotificationResult> {
  const studio = notificationRecipients("inquiry")[0];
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
