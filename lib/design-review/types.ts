/** Shared shapes for the design review (browser scan + AI suggestions). */

export type Strategy = "mobile" | "desktop";

export type IssueGroup = "responsive" | "contrast" | "accessibility" | "layout" | "speed";

export type Rect = { top: number; left: number; width: number; height: number };

export type Screenshot = { data: string; width: number; height: number };

export type IssueItem = {
  label: string;
  snippet: string;
  explanation: string;
  rect: Rect | null;
};

export type Issue = {
  id: string;
  strategy: Strategy;
  group: IssueGroup;
  auditId: string;
  title: string;
  description: string;
  displayValue: string;
  score: number | null;
  items: IssueItem[];
};

export type StrategyScan = {
  strategy: Strategy;
  scores: Record<"performance" | "accessibility" | "best-practices" | "seo", number | null>;
  viewport: Screenshot | null;
  fullPage: Screenshot | null;
  issues: Issue[];
};

export type Suggestion = {
  section: string;
  viewport: "desktop" | "mobile" | "both";
  category: string;
  priority: "high" | "medium" | "low";
  problem: string;
  suggestion: string;
  topPercent: number;
  heightPercent: number;
};

export type DesignAdvice = {
  summary: string;
  overallRating: "excellent" | "good" | "needs-work" | "poor";
  strengths: string[];
  suggestions: Suggestion[];
  issueSections: Array<{ id: string; section: string }>;
};

export type DesignReport = {
  url: string;
  createdAt: string;
  scans: StrategyScan[];
  advice: DesignAdvice | null;
  adviceError: string | null;
};

/** Compact issue list sent to the AI (no screenshots or long text). */
export type IssueDigest = {
  id: string;
  strategy: Strategy;
  group: IssueGroup;
  title: string;
  displayValue: string;
  items: Array<{ label: string; snippet: string; explanation: string; yPercent: number | null }>;
};

export const GROUP_LABELS: Record<IssueGroup, string> = {
  responsive: "Responsive & mobile",
  contrast: "Colour contrast",
  accessibility: "Readability & accessibility",
  layout: "Layout stability",
  speed: "Loading speed",
};
