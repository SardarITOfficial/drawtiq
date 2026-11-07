"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif"];

function safeName(name: string) {
  const base = name.toLowerCase().replace(/\.[a-z0-9]+$/, "");
  return base.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "image";
}

/**
 * Image input for admin forms: paste a path/URL, or upload a file to the
 * public "media" bucket. The upload uses the signed-in editor's session, so
 * Storage RLS (can_manage_content) decides who may upload.
 */
export function ImageField({
  id,
  name,
  defaultValue,
  folder,
  required,
  onValueChange,
}: {
  id: string;
  name: string;
  defaultValue: string;
  folder: string;
  required?: boolean;
  /** Called with every new value (uploads, typing, removal). */
  onValueChange?: (value: string) => void;
}) {
  const [value, setValueState] = useState(defaultValue);
  const setValue = (next: string) => {
    setValueState(next);
    onValueChange?.(next);
  };
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [broken, setBroken] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    setStatus(null);

    if (!ACCEPTED.includes(file.type)) {
      setError("Use a PNG, JPEG, WebP, or GIF image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Images must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const extension = file.type.split("/")[1].replace("jpeg", "jpg");
      const date = new Date();
      const path = `${folder}/${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID().slice(0, 8)}-${safeName(file.name)}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("media")
        .upload(path, file, { cacheControl: "31536000", contentType: file.type, upsert: false });

      if (uploadError) {
        const message = uploadError.message.toLowerCase();
        setError(
          message.includes("bucket not found")
            ? "Image uploads need the media bucket. Apply 20261101000100_media_and_service_detail.sql in Supabase."
            : message.includes("row-level security") || message.includes("unauthorized")
              ? "Your role does not allow uploading images."
              : "The upload failed. Please try again."
        );
        return;
      }

      const { data } = supabase.storage.from("media").getPublicUrl(path);
      setValue(data.publicUrl);
      setStatus("Uploaded. Save the form to use this image.");
    } catch {
      setError("The upload failed. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="admin-image-field">
      <div className="admin-image-row">
        <input
          id={id}
          className="admin-input admin-mono-input"
          name={name}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setStatus(null);
          }}
          placeholder="Upload an image or paste a path, e.g. /assets/..."
          required={required}
        />
        <button
          type="button"
          className="admin-button admin-button-secondary"
          onClick={() => fileInput.current?.click()}
          disabled={uploading}
        >
          {uploading ? "Uploading…" : "Upload"}
        </button>
        {value ? (
          <button type="button" className="admin-inline-button" onClick={() => setValue("")}>
            Remove
          </button>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED.join(",")}
          onChange={handleFile}
          hidden
        />
      </div>
      {value ? (
        <figure className="admin-image-preview-frame">
          {broken === value ? (
            <p className="admin-field-error">This image could not be loaded. Check the path or upload it again.</p>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={value}
              className="admin-image-preview"
              src={value}
              alt="Preview of the selected image"
              onError={() => setBroken(value)}
            />
          )}
          <figcaption className="admin-field-hint">Preview</figcaption>
        </figure>
      ) : null}
      {status ? <p className="admin-inline-success">{status}</p> : null}
      {error ? <p className="admin-field-error">{error}</p> : null}
    </div>
  );
}
