/** Shared by the media server code and the admin media library UI. */

export type MediaFile = {
  /** Path inside the "media" bucket, e.g. projects/2026/11/abc-cover.webp. */
  path: string;
  name: string;
  folder: string;
  url: string;
  size: number | null;
  type: string | null;
  createdAt: string | null;
};

/** An image that ships with the site code (/assets/...): usable, not deletable. */
export type BuiltInImage = { path: string; name: string; url: string };

export type MediaPlace = { label: string; href: string };

export type MediaLibraryData = {
  files: MediaFile[];
  builtIn: BuiltInImage[];
  /** Keyed by bucket path, or by site path for built-in images. */
  usage: Record<string, MediaPlace[]>;
};

export const MEDIA_MAX_BYTES = 5 * 1024 * 1024;
export const MEDIA_ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif"];
