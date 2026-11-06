import "server-only";
import { z } from "@/lib/validation/zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/env";
import { uuidSchema } from "@/lib/validation/content";
import { describeDbError } from "./errors";

export const APPLICATION_STATUSES = ["new", "reviewing", "shortlisted", "rejected", "hired", "archived"] as const;
export const applicationStatusSchema = z.enum(APPLICATION_STATUSES);
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type AdminApplication = {
  id: string;
  role_id: string | null;
  role_slug: string;
  role_title: string;
  name: string;
  email: string;
  phone: string | null;
  location: string | null;
  portfolio_url: string | null;
  linkedin_url: string | null;
  resume_url: string | null;
  cover_letter: string;
  status: ApplicationStatus;
  created_at: string;
  updated_at: string;
};

type Result<T> = { ok: true; data: T; error: null } | { ok: false; data: null; error: string };

function failure<T>(error: Parameters<typeof describeDbError>[0]): Result<T> {
  // A missing table means the careers migration has not been applied yet.
  if (error?.code === "42P01" || error?.code === "PGRST205") {
    return { ok: false, data: null, error: "Applications are not set up yet. Apply the 20261101000200 migration first." };
  }
  return { ok: false, data: null, error: describeDbError(error) };
}

export async function listApplications(status?: string, role?: string): Promise<Result<AdminApplication[]>> {
  if (!hasSupabaseEnv()) return { ok: false, data: null, error: "Supabase is not configured." };

  const supabase = await createSupabaseServerClient();
  let query = supabase.from("job_applications").select("*");
  const parsedStatus = applicationStatusSchema.safeParse(status);
  if (parsedStatus.success) query = query.eq("status", parsedStatus.data);
  if (role && /^[a-z0-9-]{1,120}$/.test(role)) query = query.eq("role_slug", role);

  const { data, error } = await query.order("created_at", { ascending: false }).limit(500);
  if (error) return failure(error);
  return { ok: true, data: (data ?? []) as AdminApplication[], error: null };
}

export async function getApplication(id: string): Promise<Result<AdminApplication>> {
  if (!hasSupabaseEnv()) return { ok: false, data: null, error: "Supabase is not configured." };
  if (!uuidSchema.safeParse(id).success) return { ok: false, data: null, error: "Invalid application id." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("job_applications").select("*").eq("id", id).maybeSingle();
  if (error) return failure(error);
  if (!data) return { ok: false, data: null, error: "Application not found." };
  return { ok: true, data: data as AdminApplication, error: null };
}
