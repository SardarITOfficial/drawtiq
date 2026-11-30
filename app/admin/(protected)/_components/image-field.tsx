"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { uploadMediaFile } from "@/lib/admin/media-upload";
import { MEDIA_ACCEPTED } from "@/lib/admin/media-types";
import { MediaPicker } from "./media-library";

/**
 * Image input for admin forms: choose from the media library, upload from the
 * computer (into the public "media" bucket), or paste a path/URL. Uploads use
 * the signed-in editor's session, so Storage RLS (can_manage_content) decides
 * who may upload.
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    setStatus(null);
    setUploading(true);
    const result = await uploadMediaFile(file, folder);
    setUploading(false);
    if (result.ok) {
      setValue(result.url);
      setStatus("Uploaded and added to the media library. Save the form to use this image.");
    } else {
      setError(result.error);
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
          placeholder="Choose or upload an image, or paste a path"
          required={required}
        />
        <span className="admin-image-buttons">
          <button
            type="button"
            className="admin-button admin-button-secondary"
            onClick={() => setPickerOpen(true)}
            disabled={uploading}
          >
            Choose from library
          </button>
          <button
            type="button"
            className="admin-button admin-button-secondary"
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
          >
            {uploading ? "Uploading…" : "Upload from computer"}
          </button>
        </span>
        {value ? (
          <button type="button" className="admin-inline-button" onClick={() => setValue("")}>
            Remove
          </button>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept={MEDIA_ACCEPTED.join(",")}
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
      <MediaPicker
        open={pickerOpen}
        folder={folder}
        onClose={() => setPickerOpen(false)}
        onPick={([url]) => {
          if (!url) return;
          setValue(url);
          setError(null);
          setStatus("Image chosen. Save the form to use it.");
        }}
      />
      {status ? <p className="admin-inline-success">{status}</p> : null}
      {error ? <p className="admin-field-error">{error}</p> : null}
    </div>
  );
}
