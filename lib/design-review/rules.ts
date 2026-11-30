import { positionLabel } from "./scan";
import type { DesignAdvice, Issue, StrategyScan, Suggestion } from "./types";

/**
 * Free design suggestions built from the automated checks, used when the AI
 * is not configured or not available. Each failing check maps to a plain
 * problem and fix, placed on the section of the page where it was found.
 */

type Rule = {
  category: string;
  priority: Suggestion["priority"];
  problem: string;
  suggestion: string;
};

const RULES: Record<string, Rule> = {
  viewport: {
    category: "Responsive",
    priority: "high",
    problem: "The page is not set up for phone screens, so it may show zoomed out or cut off.",
    suggestion: "Add a responsive viewport tag and build the layout mobile-first so it fits every screen width.",
  },
  "content-width": {
    category: "Responsive",
    priority: "high",
    problem: "Content is wider than the phone screen, so visitors have to scroll sideways.",
    suggestion: "Let images, tables and wide blocks shrink with the screen (max-width: 100%) and stack columns on small screens.",
  },
  "target-size": {
    category: "Responsive",
    priority: "medium",
    problem: "Buttons and links are small or too close together to tap easily.",
    suggestion: "Make tap areas at least 44×44 px and add more space between neighbouring links and buttons.",
  },
  "tap-targets": {
    category: "Responsive",
    priority: "medium",
    problem: "Buttons and links are small or too close together to tap easily.",
    suggestion: "Make tap areas at least 44×44 px and add more space between neighbouring links and buttons.",
  },
  "font-size": {
    category: "Typography",
    priority: "high",
    problem: "Some text is too small to read comfortably on a phone.",
    suggestion: "Use at least 16 px for body text on mobile and keep a clear size step between headings and text.",
  },
  "image-size-responsive": {
    category: "Images",
    priority: "low",
    problem: "Some images look blurry because they are smaller than the space they fill.",
    suggestion: "Export images at 2× their displayed size, or serve sharper versions for high-resolution screens.",
  },
  "uses-responsive-images": {
    category: "Images",
    priority: "low",
    problem: "Phones download images much larger than they need.",
    suggestion: "Serve smaller image sizes to small screens so the page appears faster.",
  },
  "color-contrast": {
    category: "Contrast",
    priority: "high",
    problem: "Some text does not stand out enough from its background and is hard to read.",
    suggestion: "Darken the text or lighten the background until it reaches at least 4.5:1 contrast (3:1 for large headings).",
  },
  "heading-order": {
    category: "Structure",
    priority: "low",
    problem: "Headings skip levels, so the page structure is unclear for screen readers and search engines.",
    suggestion: "Use headings in order (H1, then H2, then H3) and style them with CSS instead of picking a level for its size.",
  },
  "link-name": {
    category: "Accessibility",
    priority: "medium",
    problem: "Some links have no readable name, such as icon-only links.",
    suggestion: "Give every link visible text or an aria-label that says where it goes.",
  },
  "button-name": {
    category: "Accessibility",
    priority: "medium",
    problem: "Some buttons have no readable name, such as icon-only buttons.",
    suggestion: "Add a short text label or aria-label to every button.",
  },
  "image-alt": {
    category: "Accessibility",
    priority: "medium",
    problem: "Images are missing descriptions (alt text).",
    suggestion: "Describe meaningful images in a few words; leave decorative ones with an empty alt.",
  },
  label: {
    category: "Forms",
    priority: "medium",
    problem: "Form fields have no labels, so people may not know what to type.",
    suggestion: "Put a visible label above each field instead of relying only on placeholder text.",
  },
  "link-text": {
    category: "Content",
    priority: "low",
    problem: "Links use vague text like “click here” or “read more”.",
    suggestion: "Write link text that says what happens, for example “See our pricing”.",
  },
  "document-title": {
    category: "SEO",
    priority: "medium",
    problem: "The page has no title, so browser tabs and search results show nothing useful.",
    suggestion: "Add a clear page title with the brand name and what the page is about.",
  },
  "html-has-lang": {
    category: "Accessibility",
    priority: "low",
    problem: "The page does not say which language it is written in.",
    suggestion: "Set the lang attribute on the html tag, for example lang=\"en\".",
  },
  "landmark-one-main": {
    category: "Structure",
    priority: "low",
    problem: "The page has no main content area marked up.",
    suggestion: "Wrap the main content in a <main> element so assistive tools can jump to it.",
  },
  "image-aspect-ratio": {
    category: "Images",
    priority: "medium",
    problem: "Some images are stretched or squashed.",
    suggestion: "Keep each image's original proportions, or crop it with object-fit: cover.",
  },
  "unsized-images": {
    category: "Layout",
    priority: "medium",
    problem: "Images have no set size, so the layout jumps while they load.",
    suggestion: "Give images a width and height (or an aspect-ratio) so space is reserved before they appear.",
  },
  "cumulative-layout-shift": {
    category: "Layout",
    priority: "high",
    problem: "Content moves around while the page loads, which makes people tap the wrong thing.",
    suggestion: "Reserve space for images, embeds, banners and web fonts so nothing pushes the content down.",
  },
  "layout-shifts": {
    category: "Layout",
    priority: "medium",
    problem: "Parts of the page shift position after they first appear.",
    suggestion: "Set sizes on media and late-loading blocks, and avoid inserting content above what is already visible.",
  },
  "largest-contentful-paint": {
    category: "Speed",
    priority: "high",
    problem: "The main content, usually the hero image or headline, takes too long to appear.",
    suggestion: "Compress and preload the hero image, and load fonts and scripts so they do not block the first view.",
  },
  "first-contentful-paint": {
    category: "Speed",
    priority: "medium",
    problem: "Visitors see a blank screen for too long before anything shows.",
    suggestion: "Cut render-blocking CSS and scripts and show the first section as early as possible.",
  },
  "speed-index": {
    category: "Speed",
    priority: "medium",
    problem: "The page fills in slowly.",
    suggestion: "Lighten the first screen: fewer large images, fonts and scripts above the fold.",
  },
  "total-blocking-time": {
    category: "Speed",
    priority: "medium",
    problem: "Heavy scripts make the page slow to respond to taps and clicks.",
    suggestion: "Remove unused scripts and third-party widgets, and load the rest after the page appears.",
  },
  "render-blocking-resources": {
    category: "Speed",
    priority: "medium",
    problem: "Stylesheets and scripts block the page from showing.",
    suggestion: "Inline the critical CSS and defer scripts that are not needed for the first view.",
  },
  "render-blocking-insight": {
    category: "Speed",
    priority: "medium",
    problem: "Stylesheets and scripts block the page from showing.",
    suggestion: "Inline the critical CSS and defer scripts that are not needed for the first view.",
  },
  "uses-optimized-images": {
    category: "Speed",
    priority: "medium",
    problem: "Images are heavier than they need to be.",
    suggestion: "Compress images; most can lose half their size with no visible change.",
  },
  "modern-image-formats": {
    category: "Speed",
    priority: "low",
    problem: "Images use older, heavier formats.",
    suggestion: "Serve WebP or AVIF images for faster loading.",
  },
  "offscreen-images": {
    category: "Speed",
    priority: "low",
    problem: "Images further down the page load before they are needed.",
    suggestion: "Lazy-load images below the first screen.",
  },
};

const PRIORITY_ORDER: Record<Suggestion["priority"], number> = { high: 0, medium: 1, low: 2 };

/** Where on the page an issue's first highlighted element sits. */
function placement(issue: Issue, scan: StrategyScan) {
  const height = scan.fullPage?.height ?? 0;
  const rect = issue.items.find((item) => item.rect)?.rect ?? null;
  if (!rect || !height) return { section: "Whole page", topPercent: 0, heightPercent: 22 };
  const topPercent = Math.max(0, Math.min(95, (rect.top / height) * 100 - 2));
  const heightPercent = Math.max(8, Math.min(100 - topPercent, (rect.height / height) * 100 + 6));
  return { section: positionLabel(rect, height), topPercent, heightPercent };
}

function scoreAverage(scans: StrategyScan[], key: "accessibility" | "performance" | "best-practices" | "seo") {
  const values = scans.map((scan) => scan.scores[key]).filter((value): value is number => typeof value === "number");
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
}

export function ruleAdvice(scans: StrategyScan[]): DesignAdvice {
  const byAudit = new Map<string, { issue: Issue; scan: StrategyScan; viewports: Set<"mobile" | "desktop"> }>();
  const issueSections: DesignAdvice["issueSections"] = [];

  for (const scan of scans) {
    for (const issue of scan.issues) {
      const where = placement(issue, scan);
      if (where.section !== "Whole page") issueSections.push({ id: issue.id, section: where.section });
      const existing = byAudit.get(issue.auditId);
      if (existing) existing.viewports.add(scan.strategy);
      // Mobile shows layout problems best, so it wins the screenshot.
      else byAudit.set(issue.auditId, { issue, scan, viewports: new Set([scan.strategy]) });
    }
  }

  const suggestions: Suggestion[] = [];
  for (const [auditId, { issue, scan, viewports }] of Array.from(byAudit)) {
    const rule = RULES[auditId];
    if (!rule) continue;
    const where = placement(issue, scan);
    const count = issue.items.length;
    suggestions.push({
      section: where.section,
      viewport: viewports.size > 1 ? "both" : scan.strategy,
      category: rule.category,
      priority: rule.priority,
      problem: count > 1 && issue.group !== "speed" ? `${rule.problem} (${count} places found.)` : rule.problem,
      suggestion: rule.suggestion,
      topPercent: where.topPercent,
      heightPercent: where.heightPercent,
    });
  }
  suggestions.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

  const accessibility = scoreAverage(scans, "accessibility");
  const performance = scoreAverage(scans, "performance");
  const seo = scoreAverage(scans, "seo");
  const high = suggestions.filter((item) => item.priority === "high").length;
  const lowest = Math.min(accessibility ?? 100, performance ?? 100);
  const overallRating: DesignAdvice["overallRating"] =
    lowest >= 90 && high === 0 ? "excellent" : lowest >= 75 && high <= 1 ? "good" : lowest >= 50 ? "needs-work" : "poor";

  const strengths: string[] = [];
  if (!byAudit.has("viewport") && !byAudit.has("content-width")) strengths.push("The layout fits phone screens without sideways scrolling.");
  if (!byAudit.has("color-contrast")) strengths.push("Text has enough contrast against its background.");
  if (!byAudit.has("font-size")) strengths.push("Text is a readable size on mobile.");
  if (!byAudit.has("cumulative-layout-shift") && !byAudit.has("layout-shifts")) strengths.push("The layout stays steady while the page loads.");
  if (performance !== null && performance >= 90) strengths.push("The page loads quickly.");
  if (seo !== null && seo >= 90) strengths.push("The basics for search engines are in place.");

  const summary = suggestions.length
    ? `We found ${suggestions.length} thing${suggestions.length === 1 ? "" : "s"} to improve${high ? `, ${high} of them important` : ""}. ${
        high ? "Start with the high-priority items: they affect how easily visitors can read and use the page." : "None are serious, but fixing them will make the page feel more polished."
      }`
    : "The automated checks found no clear problems. The page reads well, fits on phones and loads steadily.";

  return { summary, overallRating, strengths: strengths.slice(0, 4), suggestions: suggestions.slice(0, 10), issueSections };
}
