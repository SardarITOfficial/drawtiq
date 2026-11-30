import { siteMarkdown } from "@/lib/content/agent-markdown";
import { isIndexingAllowed } from "@/lib/seo";

// llms.txt (https://llmstxt.org): a plain-language map of the site for AI
// answer engines. Built from the same published CMS content as the pages.
export const dynamic = "force-dynamic";

export async function GET() {
  // No map for AI answer engines while the site is kept out of indexes.
  if (!isIndexingAllowed()) {
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return new Response(await siteMarkdown(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
