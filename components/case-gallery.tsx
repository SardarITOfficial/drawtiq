"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GalleryImage } from "@/lib/content/types";
import { responsiveImage } from "@/lib/content/responsive-image";

/**
 * Layout from the number of images: one wide image, then pairs. Rows follow
 * "wide, pair, wide, pair…" so any count fills complete rows; 2 and 4 images
 * are shown as pairs only. Phones show one column.
 */
export function gallerySpans(count: number): Array<"wide" | "half"> {
  if (count === 2 || count === 4) return Array(count).fill("half");
  const spans: Array<"wide" | "half"> = [];
  while (spans.length < count) {
    const left = count - spans.length;
    if (left === 1) spans.push("wide");
    else if (left === 2) spans.push("half", "half");
    else spans.push("wide", "half", "half");
  }
  return spans.slice(0, count);
}

export function CaseGallery({ images, title }: { images: GalleryImage[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const spans = gallerySpans(images.length);
  const altFor = (image: GalleryImage, index: number) => image.alt || `${title} — image ${index + 1} of ${images.length}`;

  const show = useCallback((index: number) => {
    setOpen(index);
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  const step = useCallback((delta: number) => {
    setOpen((current) => (current === null ? current : (current + delta + images.length) % images.length));
  }, [images.length]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    const onClose = () => setOpen(null);
    element.addEventListener("keydown", onKey);
    element.addEventListener("close", onClose);
    return () => {
      element.removeEventListener("keydown", onKey);
      element.removeEventListener("close", onClose);
    };
  }, [step]);

  const current = open === null ? null : images[open];

  return (
    <>
      <div className={`case-gallery case-gallery-${Math.min(images.length, 5)}`}>
        {images.map((image, index) => (
          <button
            type="button"
            key={`${image.src}-${index}`}
            className={`case-gallery-item is-${spans[index]}`}
            onClick={() => show(index)}
            aria-label={`Open image ${index + 1} of ${images.length}`}
            data-reveal
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...responsiveImage(image.src, spans[index] === "wide" ? "(max-width: 700px) 100vw, 1240px" : "(max-width: 700px) 100vw, 620px")} alt={altFor(image, index)} loading="lazy" decoding="async" />
          </button>
        ))}
      </div>

      <dialog
        ref={dialog}
        className="case-lightbox"
        aria-label={`${title} gallery`}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        {current ? (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.src} alt={altFor(current, open!)} />
            <figcaption className="mono">
              {String(open! + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
              {current.alt ? <span>{current.alt}</span> : null}
            </figcaption>
          </figure>
        ) : null}
        {images.length > 1 ? (
          <>
            <button type="button" className="case-lightbox-nav is-prev" onClick={() => step(-1)} aria-label="Previous image">
              {"\u2190\uFE0E"}
            </button>
            <button type="button" className="case-lightbox-nav is-next" onClick={() => step(1)} aria-label="Next image">
              {"\u2192\uFE0E"}
            </button>
          </>
        ) : null}
        <button type="button" className="case-lightbox-close" onClick={() => dialog.current?.close()} aria-label="Close gallery">
          {"×"}
        </button>
      </dialog>
    </>
  );
}
