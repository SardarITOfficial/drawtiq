"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { MEDIA_ACCEPTED, MEDIA_MAX_BYTES } from "@/lib/admin/media-types";

function safeName(name: string) {
  const base = name.toLowerCase().replace(/\.[a-z0-9]+$/, "");
  return base.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "image";
}

export type UploadResult = { ok: true; url: string; path: string } | { ok: false; error: string; name: string };

/**
 * Uploads one image to the public "media" bucket with the signed-in editor's
 * session, so Storage RLS (can_manage_content) decides who may upload.
 */
export async function uploadMediaFile(file: File, folder: string): Promise<UploadResult> {
  if (!MEDIA_ACCEPTED.includes(file.type)) return { ok: false, name: file.name, error: "Use a PNG, JPEG, WebP, or GIF image." };
  if (file.size > MEDIA_MAX_BYTES) return { ok: false, name: file.name, error: "Images must be 5 MB or smaller." };

  try {
    const supabase = createSupabaseBrowserClient();
    const extension = file.type.split("/")[1].replace("jpeg", "jpg");
    const date = new Date();
    const cleanFolder = folder.replace(/[^a-z0-9-]/gi, "").toLowerCase() || "uploads";
    const path = `${cleanFolder}/${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID().slice(0, 8)}-${safeName(file.name)}.${extension}`;
    const { error } = await supabase.storage
      .from("media")
      .upload(path, file, { cacheControl: "31536000", contentType: file.type, upsert: false });

    if (error) {
      const message = error.message.toLowerCase();
      return {
        ok: false,
        name: file.name,
        error: message.includes("bucket not found")
          ? "Image uploads need the media bucket. Apply 20261101000100_media_and_service_detail.sql in Supabase."
          : message.includes("row-level security") || message.includes("unauthorized")
            ? "Your role does not allow uploading images."
            : "The upload failed. Please try again.",
      };
    }
    return { ok: true, path, url: supabase.storage.from("media").getPublicUrl(path).data.publicUrl };
  } catch {
    return { ok: false, name: file.name, error: "The upload failed. Check your connection and try again." };
  }
}
