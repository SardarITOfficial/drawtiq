import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ServiceDetailPage } from "@/components/service-detail-page";
import { getPublishedServices, getServiceDetailBySlug } from "@/lib/content/data";
import { pageSeo } from "@/lib/seo";

// Render per request: cached refreshes never complete on the host.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const detail = await getServiceDetailBySlug(params.slug);
  if (!detail) return { title: "Service not found" };
  return pageSeo({
    title: detail.seoTitle || detail.heroTitle,
    description: detail.seoDescription || detail.lead || undefined,
    alternates: { canonical: `/services/${params.slug}` },
  });
}

/** Detail page for services added in the admin (built-in ones keep their own URLs). */
export default async function ServiceSlugPage(props: Props) {
  const params = await props.params;
  const { data: services } = await getPublishedServices();
  const service = services.find((item) => item.slug === params.slug);
  if (!service) notFound();
  if (service.detailPath !== `/services/${service.slug}`) permanentRedirect(service.detailPath);
  return <ServiceDetailPage serviceSlug={params.slug} />;
}
