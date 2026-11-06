"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "@/lib/validation/zod";
import { requirePermission } from "@/lib/auth";
import { applicationStatusSchema } from "@/lib/admin/applications";
import { describeDbError } from "@/lib/admin/errors";
import type { AdminActionResult } from "@/lib/admin/action-result";
import { formString, zodFieldErrors } from "@/lib/admin/form-data";
import { uuidSchema } from "@/lib/validation/content";

const statusInputSchema = z.object({
  id: uuidSchema,
  status: applicationStatusSchema,
});

function refresh(id?: string) {
  revalidatePath("/admin/applications");
  if (id) revalidatePath(`/admin/applications/${id}`);
}

export async function updateApplicationStatus(formData: FormData): Promise<AdminActionResult> {
  const { supabase } = await requirePermission("inquiries:write");
  const parsed = statusInputSchema.safeParse({
    id: formString(formData, "id"),
    status: formString(formData, "status"),
  });

  if (!parsed.success) {
    return { ok: false, error: "Choose a valid application status.", fieldErrors: zodFieldErrors(parsed.error) };
  }

  const { data, error } = await supabase
    .from("job_applications")
    .update({ status: parsed.data.status, updated_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .select("id")
    .maybeSingle();

  if (error) return { ok: false, error: describeDbError(error) };
  if (!data) return { ok: false, error: "Application not found or you no longer have permission to edit it." };

  refresh(parsed.data.id);
  return { ok: true, id: parsed.data.id };
}

export async function deleteApplication(formData: FormData): Promise<AdminActionResult> {
  const { supabase } = await requirePermission("inquiries:write");
  const id = formString(formData, "id");
  if (!uuidSchema.safeParse(id).success) return { ok: false, error: "Invalid application id." };

  const { data, error } = await supabase.from("job_applications").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: describeDbError(error) };
  if (!data) return { ok: false, error: "Application not found or you no longer have permission to delete it." };

  refresh();
  redirect("/admin/applications");
}
