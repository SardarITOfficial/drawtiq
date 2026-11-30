"use server";

import { checkPermission } from "@/lib/auth";
import { sendEmail, studioRecipients } from "@/lib/email/notify";
import { formatStudioDateTime } from "@/lib/admin/format";

/**
 * Sends one test email to the studio inbox (INQUIRY_NOTIFICATION_TO) and
 * returns Resend's answer, so a setup problem shows its real reason.
 * Super Admin and Admin only, like every other site setting.
 */
export async function sendTestEmailAction(): Promise<{ ok: boolean; message: string }> {
  const auth = await checkPermission("settings:write");
  if (!auth.ok) return { ok: false, message: auth.error };

  const to = await studioRecipients("inquiry");
  const result = await sendEmail({
    to,
    subject: "Drawtiq website: test email",
    text: [
      "This is a test email from the Drawtiq website admin (Site settings → Email delivery).",
      "",
      "If you can read this, contact-form notifications and confirmations will be delivered.",
      "",
      `Sent: ${formatStudioDateTime(new Date())}`,
    ].join("\n"),
  });

  if (result.sent) return { ok: true, message: `Sent to ${to.join(", ")}. Check that inbox (and spam) in a minute.` };
  if (result.reason === "disabled") return { ok: false, message: "Email is turned off: EMAIL_PROVIDER is set to none." };
  if (result.reason === "unsupported") return { ok: false, message: "EMAIL_PROVIDER must be resend." };
  return { ok: false, message: result.detail ?? "The email could not be sent." };
}
