import type { Metadata } from "next";
import { ServiceDetailPage } from "@/components/service-detail-page";
import { serviceDetailMetadata } from "@/lib/content/metadata";

// Render per request: cached refreshes never complete on the host.
export const dynamic = "force-dynamic";

const ROUTE_SLUG = "service-graphic-design";

export async function generateMetadata(): Promise<Metadata> {
  return serviceDetailMetadata(ROUTE_SLUG);
}

export default function ServiceGraphicDesignPage() {
  return <ServiceDetailPage routeSlug={ROUTE_SLUG} />;
}
