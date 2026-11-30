import type { MetadataRoute } from "next";
import { getCareerRoles } from "@/lib/content/careers";
import { getPublishedPosts, getPublishedProjects, getPublishedServices } from "@/lib/content/data";
import { absoluteUrl, isIndexingAllowed } from "@/lib/seo";

// Rendered per request so published changes appear immediately.
export const dynamic = "force-dynamic";

const PAGES: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/work", priority: 0.9, changeFrequency: "weekly" },
  { path: "/services", priority: 0.9, changeFrequency: "monthly" },
  { path: "/pricing", priority: 0.8, changeFrequency: "monthly" },
  { path: "/design-review", priority: 0.7, changeFrequency: "monthly" },
  { path: "/about", priority: 0.7, changeFrequency: "monthly" },
  { path: "/team", priority: 0.6, changeFrequency: "monthly" },
  { path: "/insights", priority: 0.7, changeFrequency: "weekly" },
  { path: "/careers", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.7, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.2, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
];

const lastEdit = (value?: string | null) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Nothing to list while the site is kept out of search indexes.
  if (!isIndexingAllowed()) return [];

  const [{ data: services }, { data: projects }, { data: posts }, roles] = await Promise.all([
    getPublishedServices(),
    getPublishedProjects(),
    getPublishedPosts(),
    getCareerRoles(),
  ]);

  return [
    ...PAGES.map((page) => ({ url: absoluteUrl(page.path), changeFrequency: page.changeFrequency, priority: page.priority })),
    // Only what is published: unpublishing a page removes it from the sitemap.
    ...(services ?? []).map((service) => ({
      url: absoluteUrl(service.detailPath),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...(projects ?? []).map((project) => ({
      url: absoluteUrl(`/case-study/${project.slug}`),
      lastModified: lastEdit(project.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...(posts ?? []).map((post) => ({
      url: absoluteUrl(`/insights/${post.slug}`),
      lastModified: lastEdit(post.updatedAt || post.date),
      changeFrequency: "yearly" as const,
      priority: 0.6,
    })),
    ...roles
      .filter((role) => role.isOpen)
      .map((role) => ({ url: absoluteUrl(`/careers/${role.slug}`), changeFrequency: "weekly" as const, priority: 0.5 })),
  ];
}
