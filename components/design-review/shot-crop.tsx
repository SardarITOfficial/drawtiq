import type { CSSProperties } from "react";
import type { Rect, Screenshot } from "@/lib/design-review/types";

type Region = { x: number; y: number; width: number; height: number };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** Area around an element, wide enough to show its context. */
export function regionAround(rect: Rect, shot: Screenshot): Region {
  const width = Math.min(shot.width, Math.max(rect.width + 160, shot.width < 600 ? shot.width : 640));
  const height = Math.min(shot.height, Math.max(rect.height + 120, width * 0.42));
  return {
    x: clamp(rect.left + rect.width / 2 - width / 2, 0, shot.width - width),
    y: clamp(rect.top + rect.height / 2 - height / 2, 0, shot.height - height),
    width,
    height,
  };
}

/** A full-width band of the page, from the AI's position estimate. */
export function regionBand(topPercent: number, heightPercent: number, shot: Screenshot): Region {
  const height = Math.min((heightPercent / 100) * shot.height, shot.width * (shot.width < 600 ? 1.4 : 0.7));
  return {
    x: 0,
    width: shot.width,
    height,
    y: clamp((topPercent / 100) * shot.height, 0, shot.height - height),
  };
}

/**
 * Shows part of a full-page screenshot without re-encoding it: the image is
 * scaled and offset inside a box with the region's aspect ratio. An optional
 * rectangle outlines the element the issue is about.
 */
export function ShotCrop({
  shot,
  region,
  highlight,
  label,
}: {
  shot: Screenshot;
  region: Region;
  highlight?: Rect | null;
  label: string;
}) {
  const percent = (value: number, total: number) => `${(value / total) * 100}%`;
  const box: CSSProperties = { aspectRatio: `${region.width} / ${region.height}` };
  const image: CSSProperties = {
    width: percent(shot.width, region.width),
    left: `-${percent(region.x, region.width)}`,
    top: `-${percent(region.y, region.height)}`,
  };

  return (
    <div className="dr-crop" style={box} role="img" aria-label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shot.data} alt="" style={image} loading="lazy" decoding="async" />
      {highlight ? (
        <span
          className="dr-crop-mark"
          aria-hidden="true"
          style={{
            left: percent(highlight.left - region.x, region.width),
            top: percent(highlight.top - region.y, region.height),
            width: percent(highlight.width, region.width),
            height: percent(highlight.height, region.height),
          }}
        />
      ) : null}
    </div>
  );
}
