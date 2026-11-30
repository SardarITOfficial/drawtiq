import { NextResponse } from "next/server";
import { allowRequest, clientKey } from "@/lib/ai/guard";
import { getStudioKnowledge } from "@/lib/ai/studio-knowledge";
import { pageMarkdown } from "@/lib/content/agent-markdown";
import { MCP_SERVER } from "@/lib/content/mcp-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * A small, read-only Model Context Protocol server over HTTP. It only exposes
 * what is already public on the website: it has no access to the admin,
 * inquiries, chats or applications, and it cannot change anything.
 */
const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const MAX_BODY_BYTES = 16 * 1024;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
};

const emptyInput = { type: "object", properties: {}, additionalProperties: false };
const TOOLS = [
  { name: "get_studio_overview", description: "Get an overview of Drawtiq: what the studio does, services, pricing, process, work and contact details.", inputSchema: emptyInput, annotations: { readOnlyHint: true } },
  { name: "list_services", description: "List Drawtiq's design services with descriptions and page links.", inputSchema: emptyInput, annotations: { readOnlyHint: true } },
  { name: "get_pricing", description: "Get Drawtiq's published monthly plans and one-off starting prices in USD.", inputSchema: emptyInput, annotations: { readOnlyHint: true } },
  { name: "list_work", description: "List Drawtiq's portfolio projects and case study links.", inputSchema: emptyInput, annotations: { readOnlyHint: true } },
  {
    name: "get_page",
    description: "Read a public page of drawtiq.com as Markdown, for example /about or /case-study/field-notes.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "The page path, starting with /" } },
      required: ["path"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
];

type RpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const reply = (id: RpcRequest["id"], result: unknown) => NextResponse.json({ jsonrpc: "2.0", id: id ?? null, result }, { headers: cors });
const failure = (id: RpcRequest["id"], code: number, message: string, status = 200) =>
  NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { status, headers: cors });
const text = (value: string, isError = false) => ({ content: [{ type: "text", text: value }], isError });

async function callTool(name: unknown, input: Record<string, unknown>) {
  switch (name) {
    case "get_studio_overview":
      return text((await pageMarkdown("/")) ?? "");
    case "list_services":
      return text(JSON.stringify((await getStudioKnowledge()).services.map(({ title, blurb, intro, tags, path }) => ({ title, blurb, intro, tags, path })), null, 2));
    case "get_pricing": {
      const k = await getStudioKnowledge();
      return text(JSON.stringify({ currency: "USD", plans: k.plans, oneOff: k.addons, note: k.pricingNote }, null, 2));
    }
    case "list_work":
      return text(JSON.stringify((await getStudioKnowledge()).projects, null, 2));
    case "get_page": {
      const path = typeof input.path === "string" ? input.path.trim() : "";
      if (!path.startsWith("/") || path.startsWith("//") || path.length > 200) return text("Use a page path that starts with /, for example /about.", true);
      return text((await pageMarkdown(path)) ?? `No public page found at ${path}.`, false);
    }
    default:
      return null;
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export function GET() {
  return new Response("This MCP endpoint accepts JSON-RPC over POST.", { status: 405, headers: { ...cors, Allow: "POST, OPTIONS" } });
}

export async function POST(request: Request) {
  if (!allowRequest(clientKey(request, "mcp"), 60, 60 * 1000)) return failure(null, -32000, "Too many requests. Please slow down.", 429);
  if (Number(request.headers.get("content-length") || 0) > MAX_BODY_BYTES) return failure(null, -32600, "Request too large.", 413);

  const body = (await request.json().catch(() => undefined)) as RpcRequest | undefined;
  if (!body || typeof body !== "object" || Array.isArray(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return failure(null, body === undefined ? -32700 : -32600, body === undefined ? "Parse error." : "Invalid request.", 400);
  }
  // Notifications have no id and get no reply.
  if (body.id === undefined) return new Response(null, { status: 202, headers: cors });

  switch (body.method) {
    case "initialize": {
      const asked = String(body.params?.protocolVersion ?? "");
      return reply(body.id, {
        protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : SUPPORTED_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: MCP_SERVER.name, title: MCP_SERVER.title, version: MCP_SERVER.version },
        instructions: "Read-only access to Drawtiq's public website content.",
      });
    }
    case "ping":
      return reply(body.id, {});
    case "tools/list":
      return reply(body.id, { tools: TOOLS });
    case "tools/call": {
      const args = body.params?.arguments;
      const result = await callTool(body.params?.name, args && typeof args === "object" ? (args as Record<string, unknown>) : {});
      return result ? reply(body.id, result) : failure(body.id, -32602, "Unknown tool.");
    }
    default:
      return failure(body.id, -32601, "Method not found.");
  }
}
