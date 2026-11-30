import { ruleAdvice } from "./rules";
import { digestIssues, scanSite, sliceScreenshot } from "./scan";
import type { DesignAdvice, DesignReport, StrategyScan } from "./types";

export type ReviewStep = "scanning" | "mobile-done" | "desktop-done" | "analysing" | "done";

const STORAGE_PREFIX = "drawtiq-review:";

/** Reports are kept for the browser session so the chatbot can link to the full page. */
export function savedReport(url: string): DesignReport | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_PREFIX + url);
    return raw ? (JSON.parse(raw) as DesignReport) : null;
  } catch {
    return null;
  }
}

function saveReport(report: DesignReport) {
  try {
    window.sessionStorage.setItem(STORAGE_PREFIX + report.url, JSON.stringify(report));
  } catch {
    // Screenshots can exceed the storage quota; the report still shows now.
  }
}

async function requestAdvice(url: string, scans: StrategyScan[], signal?: AbortSignal): Promise<DesignAdvice> {
  const desktop = scans.find((scan) => scan.strategy === "desktop")?.fullPage;
  const mobile = scans.find((scan) => scan.strategy === "mobile")?.fullPage;
  const [desktopSlices, mobileSlices] = await Promise.all([
    desktop ? sliceScreenshot(desktop, 900, 1100, 4).catch(() => []) : Promise.resolve([]),
    mobile ? sliceScreenshot(mobile, 390, 1000, 2).catch(() => []) : Promise.resolve([]),
  ]);

  const response = await fetch("/api/design-review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      url,
      scores: Object.fromEntries(scans.map((scan) => [scan.strategy, scan.scores])),
      issues: digestIssues(scans),
      desktopSlices,
      mobileSlices,
    }),
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.advice) {
    throw new Error(json?.error || "Design suggestions could not be generated.");
  }
  return json.advice as DesignAdvice;
}

/**
 * Full review: scan mobile + desktop in the browser, then add design
 * suggestions. With `ai` on, the server writes them with Claude; without it,
 * or if that fails (no credit, busy), the free rule-based suggestions are used.
 */
export async function runDesignReview(
  url: string,
  onStep?: (step: ReviewStep) => void,
  signal?: AbortSignal,
  { ai = false }: { ai?: boolean } = {}
): Promise<DesignReport> {
  onStep?.("scanning");
  const scans = await scanSite(url, (strategy) => onStep?.(strategy === "mobile" ? "mobile-done" : "desktop-done"), signal);

  onStep?.("analysing");
  let advice: DesignAdvice | null = null;
  let adviceError: string | null = null;
  if (ai) {
    try {
      advice = await requestAdvice(url, scans, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
    }
  }
  try {
    advice ??= ruleAdvice(scans);
  } catch {
    adviceError = "Design suggestions could not be generated.";
  }

  const report: DesignReport = { url, createdAt: new Date().toISOString(), scans, advice, adviceError };
  saveReport(report);
  onStep?.("done");
  return report;
}

/** Short text version of a report, handed back to the chatbot. */
export function reportDigest(report: DesignReport) {
  const lines = [`Design review of ${report.url}`];
  for (const scan of report.scans) {
    const s = scan.scores;
    lines.push(
      `${scan.strategy}: performance ${s.performance ?? "n/a"}, accessibility ${s.accessibility ?? "n/a"}, best practices ${s["best-practices"] ?? "n/a"}, SEO ${s.seo ?? "n/a"}; ${scan.issues.length} issues (${scan.issues.map((issue) => issue.title).slice(0, 6).join("; ")})`
    );
  }
  if (report.advice) {
    lines.push(`Overall: ${report.advice.overallRating}. ${report.advice.summary}`);
    report.advice.suggestions.slice(0, 6).forEach((item) => {
      lines.push(`- [${item.priority}] ${item.section} (${item.viewport}): ${item.problem} -> ${item.suggestion}`);
    });
  } else if (report.adviceError) {
    lines.push(`Suggestions were not available: ${report.adviceError}`);
  }
  lines.push(`Full report link: /design-review?url=${encodeURIComponent(report.url)}`);
  return lines.join("\n");
}
