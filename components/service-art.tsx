import type { CSSProperties } from "react";

/**
 * The animated service illustrations from the homepage showcase, drawn in code
 * and styled by the .sc-* rules in global.css. Shared by the homepage hero
 * cards and the service detail hero.
 */
export type ServiceArtKind = "product" | "app" | "brand" | "graphic" | "motion" | "video";

/** Every illustration, in the order a list hands them out when names don't decide. */
export const SERVICE_ART_KINDS: ServiceArtKind[] = ["product", "app", "brand", "graphic", "motion", "video"];

export function ProductArt() {
  return (
    <span className="sc-ui">
      <span className="sc-ui-top"><i /><i /><i /><b /></span>
      <span className="sc-ui-body">
        <span className="sc-ui-side"><i /><i /><i /><i /></span>
        <span className="sc-ui-main">
          <span className="sc-ui-kpi"><i /><b /></span>
          <span className="sc-bars">
            {[62, 38, 74, 50, 88, 44, 70].map((height, i) => (
              <i key={i} style={{ "--h": `${height}%`, "--i": i } as CSSProperties} />
            ))}
          </span>
          <svg className="sc-spark" viewBox="0 0 200 48" preserveAspectRatio="none">
            <path d="M2 40 C28 38 40 22 66 26 S112 12 140 16 S180 6 198 6" pathLength="1" />
          </svg>
        </span>
      </span>
    </span>
  );
}

export function BrandArt({ ringId }: { ringId: string }) {
  return (
    <span className="sc-brand">
      <svg className="sc-ring" viewBox="0 0 200 200">
        <defs>
          <path id={ringId} d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0" />
        </defs>
        <text>
          {/* No letter-spacing: textLength places the glyphs along the ring
              exactly where the former 3px tracking put them (426 units). */}
          <textPath href={`#${ringId}`} textLength="426" lengthAdjust="spacing">IDENTITY · TYPE · COLOUR · VOICE · SYSTEM · </textPath>
        </text>
      </svg>
      <span className="sc-specimen">Aa</span>
      <span className="sc-swatches">
        <i className="sw-primary" /><i className="sw-black" /><i className="sw-background" /><i className="sw-white" />
      </span>
    </span>
  );
}

/** App / digital product: two phone screens and a user flow between them. */
export function AppArt() {
  return (
    <span className="sc-app">
      <span className="sc-phone sc-phone-back">
        <span className="sc-phone-notch" />
        <span className="sc-app-hero" />
        <i /><i /><i />
      </span>
      <svg className="sc-flow" viewBox="0 0 60 40" aria-hidden="true">
        <path d="M4 30 C20 30 24 10 52 10" pathLength="1" />
        <path className="sc-flow-tip" d="M46 5 L53 10 L46 15" />
      </svg>
      <span className="sc-phone sc-phone-front">
        <span className="sc-phone-notch" />
        <span className="sc-app-list">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} style={{ "--i": i } as CSSProperties}><b /><i /></span>
          ))}
        </span>
        <span className="sc-app-cta" />
        <span className="sc-tap" />
      </span>
    </span>
  );
}

/** Graphic design: a poster layout that keeps re-arranging on its grid. */
export function GraphicArt() {
  return (
    <span className="sc-graphic">
      <span className="sc-poster">
        <span className="sc-poster-sun" />
        <span className="sc-poster-block" />
        <span className="sc-poster-type">
          <b>Make</b>
          <b>it bold.</b>
        </span>
        <span className="sc-poster-lines"><i /><i /><i /></span>
        <span className="sc-poster-star" aria-hidden="true">✦</span>
      </span>
      <span className="sc-guides" aria-hidden="true"><i /><i /><i /></span>
    </span>
  );
}

export function MotionArt() {
  return (
    <span className="sc-motion">
      <svg className="sc-curve" viewBox="0 0 240 120">
        <path className="sc-curve-guide" d="M12 108 L228 12" />
        <path className="sc-curve-path" d="M12 108 C92 108 116 12 228 12" />
        <circle className="sc-handle" cx="92" cy="108" r="3.5" />
        <circle className="sc-handle" cx="116" cy="12" r="3.5" />
        <circle className="sc-dot sc-dot-moving" r="7">
          <animateMotion dur="2.4s" repeatCount="indefinite" path="M12 108 C92 108 116 12 228 12" keyPoints="0;1;1" keyTimes="0;0.75;1" calcMode="linear" />
        </circle>
        <circle className="sc-dot sc-dot-static" cx="228" cy="12" r="7" />
      </svg>
      <span className="sc-timeline">
        <i /><i /><i />
        <b className="sc-scrub" />
      </span>
    </span>
  );
}

export function VideoArt() {
  return (
    <span className="sc-video">
      <span className="sc-frames">
        {[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}
        <b className="sc-playhead" />
      </span>
      <span className="sc-wave">
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} style={{ "--i": i, "--h": `${30 + ((i * 37) % 65)}%` } as CSSProperties} />
        ))}
      </span>
      <span className="sc-timecode mono">00:00:24:12</span>
    </span>
  );
}

export function ServiceArt({ kind, id }: { kind: ServiceArtKind; id: string }) {
  if (kind === "brand") return <BrandArt ringId={`${id}-ring`} />;
  if (kind === "app") return <AppArt />;
  if (kind === "graphic") return <GraphicArt />;
  if (kind === "motion") return <MotionArt />;
  if (kind === "video") return <VideoArt />;
  return <ProductArt />;
}

/** An image the admin uploaded, not one of the built-in hover-preview drawings. */
export function uploadedServiceImage(path: string | null | undefined) {
  return path && !path.startsWith("/assets/services/") ? path : null;
}

/** Best illustration for a service, from its slug or title. */
export function serviceArtKind(value: string): ServiceArtKind {
  const text = value.toLowerCase();
  if (/motion|anima/.test(text)) return "motion";
  if (/video|film|edit/.test(text)) return "video";
  if (/brand|identity|logo/.test(text)) return "brand";
  if (/graphic|print|poster|packag|illustrat/.test(text)) return "graphic";
  if (/digital[- ]product|app|mobile/.test(text)) return "app";
  return "product";
}

/**
 * One illustration per service in a list: the name decides first, and a
 * service whose drawing is already taken gets the next unused one, so no two
 * cards on a page look the same.
 */
export function uniqueServiceArtKinds(values: string[]): ServiceArtKind[] {
  const used = new Set<ServiceArtKind>();
  return values.map((value) => {
    let kind = serviceArtKind(value);
    if (used.has(kind)) {
      kind = SERVICE_ART_KINDS.find((candidate) => !used.has(candidate)) ?? kind;
    }
    used.add(kind);
    return kind;
  });
}
