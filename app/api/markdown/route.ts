import { pageMarkdown } from "@/lib/content/agent-markdown";

export const dynamic = "force-dynamic";

const headers = {
  "Content-Type": "text/markdown; charset=utf-8",
  Vary: "Accept",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
};

/** Pages requested with "Accept: text/markdown" are routed here by the middleware. */
export async function GET(request: Request) {
  // Set by the middleware; the address the agent asked for stays in its browser bar.
  const path = request.headers.get("x-markdown-path") || new URL(request.url).searchParams.get("path") || "/";
  const markdown = path.startsWith("/") && !path.startsWith("//") ? await pageMarkdown(path) : null;
  if (!markdown) return new Response("# Page not found\n", { status: 404, headers });
  return new Response(markdown, { headers });
}
