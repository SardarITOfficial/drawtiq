import Link from "next/link";
import { ShowcaseStage } from "@/components/showcase-motion";
import { ServiceArt, uniqueServiceArtKinds, uploadedServiceImage } from "@/components/service-art";
import { serviceHref } from "@/lib/content/presentation";
import type { PublicService } from "@/lib/content/types";

/**
 * Services page index: a three-column grid of interactive cards, each with
 * its own moving illustration (or its uploaded image), summary and tags. Shares the showcase stage's spotlight and card tilt.
 */
export function ServiceIndexGrid({ services, tagsFallback }: { services: PublicService[]; tagsFallback: string }) {
  const kinds = uniqueServiceArtKinds(services.map((service) => `${service.slug} ${service.title}`));
  return (
    <ShowcaseStage className="sc-stage is-light svc-index">
      <div className="svc-index-grid">
        {services.map((service, index) => {
          const number = String(index + 1).padStart(2, "0");
          const tags = service.tags.length ? service.tags : tagsFallback.split("·").map((tag) => tag.trim());
          return (
            <Link key={service.slug} href={serviceHref(service)} className="sc-card svc-tile">
              <span className="sc-card-head">
                <span className="mono">{number}</span>
                <span className="sc-card-label">{service.title}</span>
                <span className="sc-card-arrow" aria-hidden="true">{"\u2197\uFE0E"}</span>
              </span>
              <span
                className="sc-card-art svc-tile-art"
                aria-hidden="true"
                style={uploadedServiceImage(service.previewPath) && service.detail?.imageBackground ? { background: service.detail.imageBackground } : undefined}
              >
                {uploadedServiceImage(service.previewPath) ? (
                  <img src={uploadedServiceImage(service.previewPath)!} alt="" loading="lazy" decoding="async" />
                ) : (
                  <ServiceArt kind={kinds[index]} id={`svc-index-${service.slug}`} />
                )}
              </span>
              <span className="svc-tile-body">
                {service.blurb ? <span className="svc-tile-blurb">{service.blurb}</span> : null}
                <span className="svc-tile-tags">
                  {tags.filter(Boolean).slice(0, 4).map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </ShowcaseStage>
  );
}
