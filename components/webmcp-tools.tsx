"use client";

import { useEffect } from "react";

type ToolResult = { content: Array<{ type: "text"; text: string }> };
type ModelContext = {
  registerTool?: (
    tool: {
      name: string;
      description: string;
      inputSchema: Record<string, unknown>;
      annotations?: { readOnlyHint?: boolean };
      execute: (input: Record<string, unknown>) => Promise<ToolResult>;
    },
    options?: { signal?: AbortSignal }
  ) => void;
};

const answer = (text: string): ToolResult => ({ content: [{ type: "text", text }] });
const noInput = { type: "object", properties: {}, additionalProperties: false };

async function readPage(path: string) {
  const response = await fetch(path, { headers: { Accept: "text/markdown" } });
  return answer(response.ok ? await response.text() : `No public page found at ${path}.`);
}

/**
 * WebMCP: tools an AI agent in the visitor's browser can use on this site.
 * They read public pages or open a page; nothing is submitted for the visitor.
 * Browsers without WebMCP skip this entirely.
 */
export function WebMcpTools() {
  useEffect(() => {
    const context = (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
    if (!context?.registerTool) return;
    const controller = new AbortController();
    const register = context.registerTool.bind(context);
    const read = (name: string, description: string, path: string) =>
      register({ name, description, inputSchema: noInput, annotations: { readOnlyHint: true }, execute: () => readPage(path) }, { signal: controller.signal });

    try {
      read("get_studio_overview", "Get an overview of Drawtiq: services, pricing, process, work and contact details.", "/");
      read("list_services", "List Drawtiq's design services.", "/services");
      read("get_pricing", "Get Drawtiq's published plans and starting prices.", "/pricing");
      read("list_work", "List Drawtiq's portfolio projects and case studies.", "/work");
      register(
        {
          name: "open_website_review",
          description: "Open Drawtiq's free design review for a public website address.",
          inputSchema: {
            type: "object",
            properties: { url: { type: "string", description: "The public website address to review" } },
            required: ["url"],
            additionalProperties: false,
          },
          execute: async ({ url }) => {
            window.location.assign(`/design-review?url=${encodeURIComponent(String(url ?? ""))}`);
            return answer("Opening the design review.");
          },
        },
        { signal: controller.signal }
      );
      register(
        {
          name: "open_contact_form",
          description: "Open the page where the visitor can send Drawtiq a project inquiry.",
          inputSchema: noInput,
          execute: async () => {
            window.location.assign("/contact");
            return answer("Opening the contact page.");
          },
        },
        { signal: controller.signal }
      );
    } catch {
      // A tool already registered, or an older WebMCP version: the site is unaffected.
    }
    return () => controller.abort();
  }, []);

  return null;
}
