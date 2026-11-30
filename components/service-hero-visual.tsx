import { ShowcaseStage } from "@/components/showcase-motion";
import { ServiceArt, type ServiceArtKind } from "@/components/service-art";

/**
 * Moving hero visual for a service detail page, built from the same animated
 * illustrations and pointer effects as the homepage showcase. When the admin
 * has uploaded a service image, it floats beside the illustration.
 */
export function ServiceHeroVisual({
  kind,
  id,
  title,
  number,
  caption,
  image,
  imageBackground,
}: {
  kind: ServiceArtKind;
  id: string;
  title: string;
  number: string;
  caption: string;
  image?: string | null;
  imageBackground?: string | null;
}) {
  return (
    <ShowcaseStage className={`sc-stage is-light svc-stage${image ? " has-image" : ""}`}>
      <div className="svc-visual">
        {image ? (
          <div className="sc-card svc-photo" style={imageBackground ? { background: imageBackground } : undefined}>
            <img src={image} alt={title} loading="eager" decoding="async" />
          </div>
        ) : null}
        <div className="sc-card svc-card">
          <span className="sc-card-head">
            <span className="mono">{number}</span>
            <span className="sc-card-label">{title}</span>
            <span className="sc-card-arrow" aria-hidden="true">{"\u2197\uFE0E"}</span>
          </span>
          <span className="sc-card-art" aria-hidden="true">
            <ServiceArt kind={kind} id={id} />
          </span>
          <span className="sc-card-caption">{caption}</span>
        </div>
        <span className="svc-chip svc-chip-a mono" aria-hidden="true">
          <span className="status-dot"></span> {title}
        </span>
        <span className="svc-chip svc-chip-b mono" aria-hidden="true">
          {number} / DRAWTIQ
        </span>
      </div>
    </ShowcaseStage>
  );
}
