"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { deleteMediaAction, loadMediaAction } from "../media/actions";
import { uploadMediaFile } from "@/lib/admin/media-upload";
import { MEDIA_ACCEPTED, type MediaLibraryData, type MediaPlace } from "@/lib/admin/media-types";

type Tile = {
  key: string;
  url: string;
  name: string;
  folder: string;
  size: number | null;
  createdAt: string | null;
  /** Bucket path for uploads; null for images that ship with the site. */
  path: string | null;
  usedIn: MediaPlace[];
};

type Filter = "all" | "uploads" | "built-in" | "unused";

function formatSize(bytes: number | null) {
  if (bytes === null) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * WordPress-style media library: browse every image the site uses (uploads
 * and built-in images), upload new ones, and delete unused uploads.
 * "manage" is the Media page; "pick" lets a form field choose images.
 */
export function MediaLibrary({
  mode,
  multiple = false,
  folder = "uploads",
  onPick,
  onCancel,
}: {
  mode: "manage" | "pick";
  multiple?: boolean;
  /** Upload folder for new files. */
  folder?: string;
  onPick?: (urls: string[]) => void;
  onCancel?: () => void;
}) {
  const [data, setData] = useState<MediaLibraryData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    const result = await loadMediaAction();
    if (result.ok) setData(result.data);
    else setLoadError(result.error);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const tiles = useMemo<Tile[]>(() => {
    if (!data) return [];
    const uploads = data.files.map((file) => ({
      key: file.path,
      url: file.url,
      name: file.name,
      folder: file.folder,
      size: file.size,
      createdAt: file.createdAt,
      path: file.path,
      usedIn: data.usage[file.path] ?? [],
    }));
    const builtIn = data.builtIn.map((image) => ({
      key: image.path,
      url: image.url,
      name: image.name,
      folder: "Built into the site",
      size: null,
      createdAt: null,
      path: null,
      usedIn: data.usage[image.path] ?? [],
    }));
    return [...uploads, ...builtIn];
  }, [data]);

  const visible = tiles.filter((tile) => {
    if (filter === "uploads" && !tile.path) return false;
    if (filter === "built-in" && tile.path) return false;
    if (filter === "unused" && (tile.usedIn.length || !tile.path)) return false;
    const needle = query.trim().toLowerCase();
    return !needle || `${tile.name} ${tile.folder}`.toLowerCase().includes(needle);
  });

  const focused = tiles.find((tile) => tile.key === focus) ?? null;

  function toggle(tile: Tile) {
    setFocus(tile.key);
    if (mode === "pick" && !multiple) {
      setSelected([tile.key]);
      return;
    }
    setSelected((current) => (current.includes(tile.key) ? current.filter((key) => key !== tile.key) : [...current, tile.key]));
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    setMessage(null);
    const uploaded: string[] = [];
    const failed: string[] = [];
    for (const [index, file] of files.entries()) {
      setBusy(`Uploading ${index + 1} of ${files.length}…`);
      const result = await uploadMediaFile(file, folder);
      if (result.ok) uploaded.push(result.path);
      else failed.push(`${result.name}: ${result.error}`);
    }
    setBusy(null);
    await load();
    if (uploaded.length) {
      // New uploads are selected, ready to use.
      setSelected((current) => (mode === "pick" && !multiple ? [uploaded[uploaded.length - 1]] : [...current, ...uploaded]));
      setFocus(uploaded[uploaded.length - 1]);
    }
    setMessage(
      failed.length
        ? { kind: "error", text: `${uploaded.length} uploaded. Not uploaded — ${failed.join(" · ")}` }
        : { kind: "ok", text: `${uploaded.length} image${uploaded.length === 1 ? "" : "s"} uploaded.` }
    );
  }

  async function handleDelete() {
    const targets = tiles.filter((tile) => selected.includes(tile.key) && tile.path);
    if (!targets.length) return;
    const used = targets.filter((tile) => tile.usedIn.length);
    const warning = used.length
      ? `\n\n${used.length} of them ${used.length === 1 ? "is" : "are"} still used on the site (${used.map((tile) => tile.name).join(", ")}). Those places will show no image until you choose another.`
      : "";
    if (!window.confirm(`Permanently delete ${targets.length} file${targets.length === 1 ? "" : "s"}? This cannot be undone.${warning}`)) return;

    setBusy("Deleting…");
    setMessage(null);
    const result = await deleteMediaAction(targets.map((tile) => tile.path!));
    setBusy(null);
    if (result.ok) {
      setSelected([]);
      setFocus(null);
      setMessage({ kind: "ok", text: `${result.deleted} file${result.deleted === 1 ? "" : "s"} deleted.` });
      await load();
    } else {
      setMessage({ kind: "error", text: result.error });
    }
  }

  const selectedTiles = tiles.filter((tile) => selected.includes(tile.key));
  const deletable = selectedTiles.filter((tile) => tile.path).length;

  return (
    <div className={`media-library is-${mode}`}>
      <div className="media-toolbar">
        <input
          className="admin-input"
          type="search"
          placeholder="Search by file name or folder"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search media"
        />
        <select className="admin-input" value={filter} onChange={(event) => setFilter(event.target.value as Filter)} aria-label="Show">
          <option value="all">All images</option>
          <option value="uploads">Uploaded</option>
          <option value="built-in">Built into the site</option>
          <option value="unused">Unused uploads</option>
        </select>
        <button type="button" className="admin-button" onClick={() => fileInput.current?.click()} disabled={Boolean(busy)}>
          Upload from computer
        </button>
        <input ref={fileInput} type="file" accept={MEDIA_ACCEPTED.join(",")} multiple onChange={handleFiles} hidden />
      </div>

      {busy ? <p className="admin-field-hint" role="status">{busy}</p> : null}
      {message ? (
        <p className={message.kind === "ok" ? "admin-inline-success" : "admin-field-error"} role="status">
          {message.text}
        </p>
      ) : null}
      {loadError ? <p className="admin-field-error">{loadError}</p> : null}

      <div className="media-body">
        {!data ? (
          loadError ? null : <p className="admin-field-hint">Loading media…</p>
        ) : visible.length === 0 ? (
          <p className="admin-field-hint">{tiles.length ? "No images match." : "No images yet. Upload the first one."}</p>
        ) : (
          <ul className="media-grid">
            {visible.map((tile) => {
              const isSelected = selected.includes(tile.key);
              return (
                <li key={tile.key}>
                  <button
                    type="button"
                    className={`media-tile${isSelected ? " is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => toggle(tile)}
                    onDoubleClick={() => {
                      if (mode === "pick" && !multiple) onPick?.([tile.url]);
                    }}
                    title={tile.name}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={tile.url} alt="" loading="lazy" decoding="async" />
                    <span className="media-tile-name">{tile.name}</span>
                    {!tile.path ? <span className="media-badge">Built-in</span> : tile.usedIn.length ? null : <span className="media-badge is-muted">Unused</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {focused ? (
          <aside className="media-details" aria-label="Image details">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={focused.url} alt="" />
            <p className="media-details-name">{focused.name}</p>
            <p className="admin-field-hint">
              {focused.folder}
              {focused.size !== null ? ` · ${formatSize(focused.size)}` : ""}
              {focused.createdAt ? ` · ${new Date(focused.createdAt).toLocaleDateString()}` : ""}
            </p>
            <input className="admin-input admin-mono-input" readOnly value={focused.url} aria-label="Image address" onFocus={(event) => event.target.select()} />
            <p className="admin-field-label">Used in</p>
            {focused.usedIn.length ? (
              <ul className="media-used-in">
                {focused.usedIn.map((place) => (
                  <li key={place.href}>
                    {mode === "manage" ? <Link href={place.href}>{place.label}</Link> : place.label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="admin-field-hint">Not used anywhere yet.</p>
            )}
            {!focused.path ? <p className="admin-field-hint">Part of the site code: it can be used, but not deleted here.</p> : null}
          </aside>
        ) : null}
      </div>

      <div className="media-footer">
        <span className="admin-field-hint">{selectedTiles.length ? `${selectedTiles.length} selected` : `${visible.length} of ${tiles.length} images`}</span>
        <div className="admin-row-actions">
          {mode === "manage" ? (
            <>
              {selectedTiles.length ? (
                <button type="button" className="admin-inline-button" onClick={() => setSelected([])}>
                  Clear selection
                </button>
              ) : null}
              <button type="button" className="admin-button admin-button-danger" onClick={handleDelete} disabled={!deletable || Boolean(busy)}>
                Delete {deletable ? deletable : ""} permanently
              </button>
            </>
          ) : (
            <>
              <button type="button" className="admin-button admin-button-secondary" onClick={onCancel}>
                Cancel
              </button>
              <button
                type="button"
                className="admin-button"
                disabled={!selectedTiles.length}
                onClick={() => onPick?.(selectedTiles.map((tile) => tile.url))}
              >
                {multiple ? `Add ${selectedTiles.length || ""} image${selectedTiles.length === 1 ? "" : "s"}` : "Use this image"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** The library in a modal, for image fields. */
export function MediaPicker({
  open,
  multiple,
  folder,
  onPick,
  onClose,
}: {
  open: boolean;
  multiple?: boolean;
  folder?: string;
  onPick: (urls: string[]) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="media-dialog"
      onClose={onClose}
      aria-label="Media library"
      // The picker sits inside the record form: Enter in its search box must not submit that form.
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
      }}
    >
      <div className="media-dialog-head">
        <h2>Media library</h2>
        <button type="button" className="admin-inline-button" onClick={onClose} aria-label="Close media library">
          Close
        </button>
      </div>
      {open ? (
        <MediaLibrary
          mode="pick"
          multiple={multiple}
          folder={folder}
          onCancel={onClose}
          onPick={(urls) => {
            onPick(urls);
            onClose();
          }}
        />
      ) : null}
    </dialog>
  );
}
