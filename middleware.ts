import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname !== "/admin" && !pathname.startsWith("/admin/")) {
    // A public page requested as Markdown by an AI agent.
    const url = request.nextUrl.clone();
    url.pathname = "/api/markdown";
    url.search = "";
    const headers = new Headers(request.headers);
    headers.set("x-markdown-path", pathname);
    return NextResponse.rewrite(url, { request: { headers } });
  }
  return updateSession(request);
}

export const config = {
  // Only admin routes need auth, and only requests asking for Markdown need the
  // agent route. Normal visits to public pages skip middleware entirely.
  matcher: [
    "/admin",
    "/admin/:path*",
    {
      source: "/((?!api|_next|admin|auth|assets|mcp|\\.well-known|.*\\..*).*)",
      has: [{ type: "header", key: "accept", value: "(.*)text/markdown(.*)" }],
    },
  ],
};
