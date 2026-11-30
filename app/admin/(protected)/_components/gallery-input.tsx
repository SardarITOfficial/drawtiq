"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { uploadMediaFile } from "@/lib/admin/media-upload";
import { MEDIA_ACCEPTED } from "@/lib/admin/media-types";
import { MediaPicker } from "./media-library";

export type GalleryItem = { src: string; alt: string };

export function parseGallery(value: string): GalleryItem[] {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) =>
        typeof item === "string"
          ? { src: item, alt: "" }
          : item && typeof item === "object"
            ? { src: String((item as Record<string, unknown>).src ?? ""), alt: String((item as Record<string, unknown>).alt ?? "") }
            : { src: "", alt: "" }
      )
      .filter((item) => item.src);
  } catch {
    return [];
  }
}

/**
 * Image gallery editor: add any number of images from the media library or
 * the computer, reorder them, describe each one, and remove them. Submitted
 * as a JSON array of { src, alt } through a hidden input.
 */
export function GalleryInput({ name, id, defaultValue, folder = "projects" }: { name: string; id: string; defaultValue: string; folder?: string }) {
  const [items, setItems] = useState<GalleryItem[]>(() => parseGallery(defaultValue));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const add = (urls: string[]) =>
    setItems((current) => [...current, ...urls.filter((url) => !current.some((item) => item.src === url)).map((src) => ({ src, alt: "" }))]);
  const move = (from: number, to: number) =>
    setItems((current) => {
      if (to < 0 || to >= current.length) return current;
      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    setError(null);
    const urls: string[] = [];
    const failed: string[] = [];
    for (const [index, file] of files.entries()) {
      setBusy(`Uploading ${index + 1} of ${files.length}…`);
      const result = await uploadMediaFile(file, folder);
      if (result.ok) urls.push(result.url);
      else failed.push(`${result.name}: ${result.error}`);
    }
    setBusy(null);
    add(urls);
    if (failed.length) setError(`Not uploaded — ${failed.join(" · ")}`);
  }

  return (
    <div className="admin-gallery" id={id}>
      <input type="hidden" name={name} value={JSON.stringify(items)} />
      {items.length ? (
        <ol className="admin-gallery-list">
          {items.map((item, index) => (
            <li className="admin-gallery-item" key={`${item.src}-${index}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.src} alt="" loading="lazy" />
              <input
                className="admin-input"
                value={item.alt}
                placeholder="Describe the image (alt text)"
                aria-label={`Image ${index + 1} description`}
                maxLength={200}
                onChange={(event) =>
                  setItems((current) => current.map((entry, i) => (i === index ? { ...entry, alt: event.target.value } : entry)))
                }
              />
              <div className="admin-row-actions">
                <button type="button" className="admin-inline-button" disabled={index === 0} onClick={() => move(index, index - 1)} aria-label={`Move image ${index + 1} earlier`}>
                  {"\u2190\uFE0E"}
                </button>
                <button type="button" className="admin-inline-button" disabled={index === items.length - 1} onClick={() => move(index, index + 1)} aria-label={`Move image ${index + 1} later`}>
                  {"\u2192\uFE0E"}
                </button>
                <button type="button" className="admin-inline-button admin-danger-text" onClick={() => setItems((current) => current.filter((_, i) => i !== index))} aria-label={`Remove image ${index + 1}`}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="admin-field-hint">No gallery images. The gallery section is hidden on the case study.</p>
      )}
      <div className="admin-image-buttons">
        <button type="button" className="admin-button admin-button-secondary" onClick={() => setPickerOpen(true)} disabled={Boolean(busy)}>
          Add from library
        </button>
        <button type="button" className="admin-button admin-button-secondary" onClick={() => fileInput.current?.click()} disabled={Boolean(busy)}>
          {busy ?? "Upload from computer"}
        </button>
        <input ref={fileInput} type="file" accept={MEDIA_ACCEPTED.join(",")} multiple onChange={handleFiles} hidden />
      </div>
      {error ? <p className="admin-field-error">{error}</p> : null}
      <MediaPicker open={pickerOpen} multiple folder={folder} onClose={() => setPickerOpen(false)} onPick={add} />
    </div>
  );
}
