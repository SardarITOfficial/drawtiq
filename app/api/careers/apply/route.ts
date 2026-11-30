import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "@/lib/validation/zod";
import { getCareerRole } from "@/lib/content/careers";
import { getGlobalSettings } from "@/lib/content/cms";
import { sendEmail, studioRecipients } from "@/lib/email/notify";
import { formatStudioDateTime } from "@/lib/admin/format";
import { getSupabasePublicEnv, hasSupabaseEnv } from "@/lib/env";
import { sanitizeMultiline, sanitizeSingleLine } from "@/lib/validation/inquiry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 32 * 1024;
const MIN_FORM_TIME_MS = 3000;

const line = (max: number, label: string, required = false) =>
  z
    .string()
    .transform(sanitizeSingleLine)
    .pipe(
      required
        ? z.string().min(1, `${label} is required.`).max(max, `${label} is too long.`)
        : z.string().max(max, `${label} is too long.`)
    );

const url = (label: string, required = false) =>
  z
    .string()
    .transform(sanitizeSingleLine)
    .refine((value) => (!required && value === "") || /^https?:\/\/\S+\.\S+/i.test(value), `${label} must be a full link starting with https://`)
    .pipe(z.string().max(500, `${label} is too long.`));

const applicationSchema = z.object({
  role: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Unknown role."),
  name: line(120, "Name", true),
  email: z
    .string()
    .transform((value) => sanitizeSingleLine(value).toLowerCase())
    .pipe(z.string().email("Enter a valid email address.").max(254)),
  phone: line(40, "Phone").optional().default(""),
  location: line(120, "Location").optional().default(""),
  portfolio_url: url("Portfolio link", true),
  linkedin_url: url("LinkedIn link").optional().default(""),
  resume_url: url("CV link").optional().default(""),
  cover_letter: z
    .string()
    .transform(sanitizeMultiline)
    .pipe(z.string().min(20, "Tell us a little more (at least 20 characters).").max(6000, "Your note is too long.")),
  consent: z.literal(true, { error: "Please agree so we can store your application." }),
  website: z.string().optional().default(""),
  elapsedMs: z.number().int().nonnegative().optional(),
});

function json(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function clientIp(request: Request) {
  const candidate =
    request.headers.get("x-nf-client-connection-ip")?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    null;
  return candidate && candidate.length <= 128 ? candidate : null;
}

function hash(value: string) {
  const salt = process.env.INQUIRY_HASH_SALT?.trim() ?? "";
  return createHash("sha256").update(`drawtiq:${salt}:${value}`).digest("hex");
}

/**
 * Public job application endpoint. The only write path is the
 * submit_job_application database function (validates the role, rate-limits,
 * inserts). Emails are best-effort and sent only after the application is
 * stored, so an email outage never loses an application.
 */
export async function POST(request: Request) {
  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
    return json({ ok: false, error: "Send the application as JSON." }, 415);
  }

  const raw = await request.text().catch(() => "");
  if (!raw || Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return json({ ok: false, error: "The application could not be read." }, 400);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "Invalid request." }, 400);
  }

  const parsed = applicationSchema.safeParse(payload);
  if (!parsed.success) {
    return json(
      { ok: false, error: "Please check the highlighted fields.", fields: parsed.error.flatten().fieldErrors },
      400
    );
  }

  const input = parsed.data;

  // Honeypot or too-fast submissions look successful but are not stored.
  if (input.website || (input.elapsedMs !== undefined && input.elapsedMs < MIN_FORM_TIME_MS)) {
    return json({ ok: true, emailed: false }, 201);
  }

  if (!hasSupabaseEnv()) {
    return json({ ok: false, error: "Applications are not available right now." }, 503);
  }

  const env = getSupabasePublicEnv();
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const ip = clientIp(request);

  const { data: applicationId, error } = await supabase.rpc("submit_job_application", {
    p_role_slug: input.role,
    p_name: input.name,
    p_email: input.email,
    p_phone: input.phone || null,
    p_location: input.location || null,
    p_portfolio_url: input.portfolio_url || null,
    p_linkedin_url: input.linkedin_url || null,
    p_resume_url: input.resume_url || null,
    p_cover_letter: input.cover_letter,
    p_ip_hash: ip ? hash(`ip:${ip}`) : null,
  });

  if (error) {
    // Do not log applicant details.
    console.error("Job application failed:", error.code);
    if (error.code === "P0001") {
      return json({ ok: false, error: "Too many applications from this email. Please try again later." }, 429);
    }
    if (error.code === "DT404") {
      return json({ ok: false, error: "This role is no longer listed." }, 404);
    }
    if (error.code === "DT409") {
      return json({ ok: false, error: "This role is not accepting applications right now." }, 409);
    }
    if (error.code === "PGRST202") {
      return json({ ok: false, error: "Applications are not available right now. Please email us instead." }, 503);
    }
    return json({ ok: false, error: "We could not save your application. Please try again." }, 500);
  }

  const [{ data: settings }, role] = await Promise.all([getGlobalSettings(), getCareerRole(input.role)]);
  const studio = await studioRecipients("careers");
  const studioTo = studio.length ? studio : [settings?.careers_email || settings?.contact_email || "contact@drawtiq.com"];
  const roleTitle = role?.title ?? input.role.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const submittedAt = formatStudioDateTime(new Date());

  const [studioMail, applicantMail] = await Promise.all([
    sendEmail({
      to: studioTo,
      replyTo: input.email,
      subject: `New application — ${roleTitle} — ${input.name}`,
      text: [
        "New job application from the Drawtiq website",
        "",
        `Role: ${roleTitle}`,
        `Name: ${input.name}`,
        `Email: ${input.email}`,
        `Phone: ${input.phone || "—"}`,
        `Location: ${input.location || "—"}`,
        `Portfolio: ${input.portfolio_url || "—"}`,
        `LinkedIn: ${input.linkedin_url || "—"}`,
        `CV: ${input.resume_url || "—"}`,
        `Submitted: ${submittedAt}`,
        applicationId ? `Application ID: ${applicationId}` : null,
        "",
        "Why this role:",
        input.cover_letter,
        "",
        "Reply to this email to contact the applicant. Manage applications in Admin → Applications.",
      ]
        .filter((value): value is string => value !== null)
        .join("\n"),
    }),
    sendEmail({
      to: [input.email],
      replyTo: studioTo[0],
      subject: `We received your application — ${roleTitle}`,
      text: [
        `Hi ${input.name},`,
        "",
        `Thank you for applying for the ${roleTitle} role at Drawtiq. Your application has reached us, and a real person will read it.`,
        "",
        "If it is a fit, we will be in touch to set up a relaxed call. Either way, we will let you know.",
        "",
        "— The Drawtiq team",
      ].join("\n"),
    }),
  ]);

  return json({ ok: true, emailed: applicantMail.sent, notified: studioMail.sent }, 201);
}
