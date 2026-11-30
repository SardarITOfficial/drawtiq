import type { Issue, IssueDigest, IssueGroup, IssueItem, Rect, Screenshot, Strategy, StrategyScan } from "./types";

/**
 * Browser-side half of the design review. Google PageSpeed Insights loads the
 * page in a real browser (mobile and desktop) and returns screenshots, element
 * positions and Lighthouse audits. It runs from the visitor's browser because a
 * scan takes 20-60 seconds, longer than a server request may run.
 */
const PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const CATEGORIES = ["PERFORMANCE", "ACCESSIBILITY", "BEST_PRACTICES", "SEO"];

/** Lighthouse audits that matter for design, and the group each belongs to. */
const AUDIT_GROUPS: Record<string, IssueGroup> = {
  viewport: "responsive",
  "content-width": "responsive",
  "target-size": "responsive",
  "tap-targets": "responsive",
  "font-size": "responsive",
  "image-size-responsive": "responsive",
  "uses-responsive-images": "responsive",
  "color-contrast": "contrast",
  "heading-order": "accessibility",
  "link-name": "accessibility",
  "button-name": "accessibility",
  "image-alt": "accessibility",
  label: "accessibility",
  "link-text": "accessibility",
  "document-title": "accessibility",
  "html-has-lang": "accessibility",
  "landmark-one-main": "accessibility",
  "image-aspect-ratio": "layout",
  "unsized-images": "layout",
  "cumulative-layout-shift": "layout",
  "layout-shifts": "layout",
  "largest-contentful-paint": "speed",
  "first-contentful-paint": "speed",
  "speed-index": "speed",
  "total-blocking-time": "speed",
  "render-blocking-resources": "speed",
  "render-blocking-insight": "speed",
  "uses-optimized-images": "speed",
  "modern-image-formats": "speed",
  "offscreen-images": "speed",
};

const MAX_ITEMS = 6;

export const SCANNER_OFFLINE_MESSAGE =
  "Our website scanner is temporarily offline. Send us your link on the contact page and we'll review it ourselves.";

/** "example.com" -> "https://example.com/"; null when it is not a public web address. */
export function normalizeUrl(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!/^https?:$/.test(url.protocol)) return null;
    const host = url.hostname.toLowerCase();
    if (!host.includes(".") || host === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.endsWith(".local")) {
      return null;
    }
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

type LhNode = {
  type?: string;
  lhId?: string;
  selector?: string;
  snippet?: string;
  nodeLabel?: string;
  explanation?: string;
  boundingRect?: { top: number; left: number; width: number; height: number };
};

function findNode(value: unknown): LhNode | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.type === "node") return record as LhNode;
  for (const key of ["node", "element", "source"]) {
    const nested = record[key];
    if (nested && typeof nested === "object" && (nested as LhNode).type === "node") return nested as LhNode;
  }
  return null;
}

const trim = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Lighthouse descriptions end with a markdown "Learn more" link; keep the sentence. */
const plainDescription = (value: unknown) => trim(value, 400).replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s*Learn (more|how)[^.]*\.?$/i, "");

function toRect(node: LhNode | null, nodes: Record<string, Rect>): Rect | null {
  const rect = (node?.lhId && nodes[node.lhId]) || node?.boundingRect;
  if (!rect || !rect.width || !rect.height) return null;
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

function extractIssues(strategy: Strategy, audits: Record<string, any>, nodes: Record<string, Rect>): Issue[] {
  const issues: Issue[] = [];
  for (const [auditId, group] of Object.entries(AUDIT_GROUPS)) {
    const audit = audits[auditId];
    if (!audit || audit.score === null || audit.score === undefined) continue;
    if (audit.scoreDisplayMode === "notApplicable" || audit.scoreDisplayMode === "manual") continue;
    if (audit.score >= 0.9) continue;

    const rawItems: unknown[] = Array.isArray(audit.details?.items) ? audit.details.items : [];
    const items: IssueItem[] = [];
    for (const raw of rawItems) {
      const node = findNode(raw);
      if (!node && group !== "speed") continue;
      items.push({
        label: trim(node?.nodeLabel || (raw as any)?.url || "", 120),
        snippet: trim(node?.snippet, 160),
        explanation: trim(node?.explanation, 240),
        rect: toRect(node, nodes),
      });
      if (items.length >= MAX_ITEMS) break;
    }

    issues.push({
      id: `${strategy}:${auditId}`,
      strategy,
      group,
      auditId,
      title: trim(audit.title, 160),
      description: plainDescription(audit.description),
      displayValue: trim(audit.displayValue, 80),
      score: typeof audit.score === "number" ? audit.score : null,
      items,
    });
  }
  return issues;
}

async function runPageSpeed(url: string, strategy: Strategy, signal?: AbortSignal): Promise<StrategyScan> {
  const params = new URLSearchParams({ url, strategy });
  CATEGORIES.forEach((category) => params.append("category", category));
  const key = process.env.NEXT_PUBLIC_PAGESPEED_API_KEY;
  if (key) params.set("key", key);

  let response: Response;
  try {
    response = await fetch(`${PSI_ENDPOINT}?${params}`, { signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("The scanner could not be reached. Check your connection and try again.");
  }
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.lighthouseResult) {
    const message: string = json?.error?.message || "";
    // The scanning service refused our access key: retrying cannot help, so
    // say so, and leave the real reason in the browser console for diagnosis.
    if (response.status === 401 || response.status === 403 || /api key/i.test(message)) {
      console.error("Design review scanner refused the request", response.status, json?.error?.status, message);
      throw new Error(SCANNER_OFFLINE_MESSAGE);
    }
    if (response.status === 429 || /quota/i.test(message)) {
      throw new Error("The scanner is busy right now. Please try again in a few minutes.");
    }
    if (/FAILED_DOCUMENT_REQUEST|ERRORED_DOCUMENT_REQUEST|DNS|unreachable|NO_FCP/i.test(message)) {
      throw new Error("That website could not be loaded. Check the address and that the site is public.");
    }
    throw new Error("The website could not be scanned. Please try again.");
  }

  const lh = json.lighthouseResult;
  const full = lh.fullPageScreenshot;
  const nodes: Record<string, Rect> = full?.nodes ?? {};
  const score = (id: string) => {
    const value = lh.categories?.[id]?.score;
    return typeof value === "number" ? Math.round(value * 100) : null;
  };
  const finalShot = lh.audits?.["final-screenshot"]?.details?.data;

  return {
    strategy,
    scores: {
      performance: score("performance"),
      accessibility: score("accessibility"),
      "best-practices": score("best-practices"),
      seo: score("seo"),
    },
    viewport: typeof finalShot === "string" ? { data: finalShot, width: 0, height: 0 } : null,
    fullPage: full?.screenshot?.data
      ? { data: full.screenshot.data, width: full.screenshot.width, height: full.screenshot.height }
      : null,
    issues: extractIssues(strategy, lh.audits ?? {}, nodes),
  };
}

/** Scan the page on mobile and desktop at the same time. */
export async function scanSite(url: string, onStep?: (strategy: Strategy) => void, signal?: AbortSignal) {
  return Promise.all(
    (["mobile", "desktop"] as Strategy[]).map(async (strategy) => {
      const scan = await runPageSpeed(url, strategy, signal);
      onStep?.(strategy);
      return scan;
    })
  );
}

export function digestIssues(scans: StrategyScan[]): IssueDigest[] {
  return scans.flatMap((scan) =>
    scan.issues.map((issue) => ({
      id: issue.id,
      strategy: issue.strategy,
      group: issue.group,
      title: issue.title,
      displayValue: issue.displayValue,
      items: issue.items.slice(0, 4).map((item) => ({
        label: item.label,
        snippet: item.snippet.slice(0, 100),
        explanation: item.explanation.slice(0, 160),
        yPercent:
          item.rect && scan.fullPage?.height
            ? Math.round((item.rect.top / scan.fullPage.height) * 100)
            : null,
      })),
    }))
  );
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Screenshot could not be read."));
    image.src = src;
  });
}

/**
 * Cut a tall full-page screenshot into readable slices (JPEG, base64 without
 * the data: prefix) for the AI, so small details are not lost to downscaling.
 */
export async function sliceScreenshot(shot: Screenshot, width: number, sliceHeight: number, maxSlices: number) {
  const image = await loadImage(shot.data);
  const scale = width / image.naturalWidth;
  const totalHeight = Math.min(image.naturalHeight * scale, sliceHeight * maxSlices);
  const slices: string[] = [];
  for (let y = 0; y < totalHeight; y += sliceHeight) {
    const height = Math.min(sliceHeight, totalHeight - y);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) break;
    context.drawImage(image, 0, y / scale, image.naturalWidth, height / scale, 0, 0, width, height);
    slices.push(canvas.toDataURL("image/jpeg", 0.72).split(",")[1] ?? "");
  }
  return slices.filter(Boolean);
}

/** Rough position name for an element, used until the AI names the section. */
export function positionLabel(rect: Rect | null, pageHeight: number) {
  if (!rect || !pageHeight) return "On the page";
  const ratio = rect.top / pageHeight;
  if (ratio < 0.08) return "Header & navigation";
  if (ratio < 0.25) return "Top section";
  if (ratio < 0.6) return "Middle of the page";
  if (ratio < 0.88) return "Lower section";
  return "Footer area";
}
