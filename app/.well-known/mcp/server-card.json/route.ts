import { NextResponse } from "next/server";
import { MCP_SERVER } from "@/lib/content/mcp-server";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-static";

/** MCP Server Card (SEP-1649): how agents discover the read-only server at /mcp. */
export function GET() {
  const endpoint = absoluteUrl("/mcp");
  return NextResponse.json(
    {
      name: MCP_SERVER.name,
      title: MCP_SERVER.title,
      version: MCP_SERVER.version,
      description: MCP_SERVER.description,
      url: endpoint,
      endpoint,
      serverInfo: { name: MCP_SERVER.name, title: MCP_SERVER.title, version: MCP_SERVER.version },
      protocolVersion: "2025-11-25",
      transport: { type: "streamable-http", endpoint },
      capabilities: { tools: { listChanged: false } },
      authentication: { required: false, schemes: [] },
      tools: ["get_studio_overview", "list_services", "get_pricing", "list_work", "get_page"],
      documentationUrl: absoluteUrl("/llms.txt"),
    },
    { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" } }
  );
}
