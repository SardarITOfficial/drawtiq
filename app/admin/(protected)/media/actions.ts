"use server";

import { checkPermission } from "@/lib/auth";
import { isSafeMediaPath, loadMediaLibrary, MEDIA_BUCKET } from "@/lib/admin/media";
import type { MediaLibraryData } from "@/lib/admin/media-types";

/**
 * Media library actions. Same access as uploading an image today
 * (content:write = Super Admin, Admin, Editor); Storage RLS
 * (can_manage_content) is enforced again because the signed-in user's
 * session client is used, never a service key.
 */
export async function loadMediaAction(): Promise<{ ok: true; data: MediaLibraryData } | { ok: false; error: string }> {
  const auth = await checkPermission("content:write");
  if (!auth.ok) return { ok: false, error: auth.error };
  try {
    return { ok: true, data: await loadMediaLibrary(auth.supabase) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return {
      ok: false,
      error: /bucket not found/i.test(message)
        ? "The media bucket is missing. Apply 20261101000100_media_and_service_detail.sql in Supabase."
        : "The media library could not be loaded. Please try again.",
    };
  }
}

export async function deleteMediaAction(paths: string[]): Promise<{ ok: true; deleted: number } | { ok: false; error: string }> {
  const auth = await checkPermission("content:write");
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!Array.isArray(paths) || paths.length === 0 || paths.length > 100 || !paths.every(isSafeMediaPath)) {
    return { ok: false, error: "Choose up to 100 uploaded files to delete." };
  }

  const { data, error } = await auth.supabase.storage.from(MEDIA_BUCKET).remove(paths);
  if (error) {
    return {
      ok: false,
      error: /row-level security|unauthorized/i.test(error.message)
        ? "Your role does not allow deleting media."
        : "The files could not be deleted. Please try again.",
    };
  }
  // Storage returns only the objects it actually removed.
  if (!data?.length) return { ok: false, error: "Nothing was deleted. Your role may not allow deleting media." };
  return { ok: true, deleted: data.length };
}
