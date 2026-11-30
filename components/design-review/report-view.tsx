"use client";

import { useMemo, useState } from "react";
import { positionLabel } from "@/lib/design-review/scan";
import { GROUP_LABELS, type DesignReport, type IssueGroup, type Strategy, type StrategyScan } from "@/lib/design-review/types";
import { ShotCrop, regionAround, regionBand } from "./shot-crop";

const RATING_LABELS = {
  excellent: "Excellent",
  good: "Good",
  "needs-work": "Needs work",
  poor: "Poor",
} as const;

const SCORE_LABELS = [
  ["performance", "Performance"],
  ["accessibility", "Accessibility"],
  ["best-practices", "Best practices"],
  ["seo", "SEO"],
] as const;

const GROUP_ORDER: IssueGroup[] = ["responsive", "contrast", "accessibility", "layout", "speed"];

function scoreTone(value: number | null) {
  if (value === null) return "is-none";
  if (value >= 90) return "is-good";
  if (value >= 50) return "is-ok";
  return "is-bad";
}

function ScoreRing({ value, label }: { value: number | null; label: string }) {
  const angle = value === null ? 0 : (value / 100) * 360;
  return (
    <div className={`dr-score ${scoreTone(value)}`}>
      <span className="dr-score-ring" style={{ ["--angle" as string]: `${angle}deg` }}>
        <b>{value ?? "–"}</b>
      </span>
      <span className="dr-score-label">{label}</span>
    </div>
  );
}

function scanFor(report: DesignReport, strategy: Strategy) {
  return report.scans.find((scan) => scan.strategy === strategy) ?? null;
}

export function ReportView({ report }: { report: DesignReport }) {
  const [group, setGroup] = useState<IssueGroup | "all">("all");
  const desktop = scanFor(report, "desktop");
  const mobile = scanFor(report, "mobile");
  const sectionById = useMemo(
    () => new Map((report.advice?.issueSections ?? []).map((item) => [item.id, item.section])),
    [report.advice]
  );
  const issues = report.scans.flatMap((scan) => scan.issues.map((issue) => ({ issue, scan })));
  const counts = GROUP_ORDER.map((key) => ({ key, count: issues.filter(({ issue }) => issue.group === key).length }));
  const visible = issues
    .filter(({ issue }) => group === "all" || issue.group === group)
    .sort((a, b) => GROUP_ORDER.indexOf(a.issue.group) - GROUP_ORDER.indexOf(b.issue.group));
  const advice = report.advice;

  return (
    <div className="dr-report">
      <section className="dr-panel dr-overview" aria-labelledby="dr-overview-title">
        <div className="dr-overview-text">
          <p className="eyebrow">Report for</p>
          <h2 id="dr-overview-title" className="dr-url">{report.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</h2>
          {advice ? (
            <>
              <span className={`dr-rating is-${advice.overallRating}`}>{RATING_LABELS[advice.overallRating]}</span>
              <p className="dr-summary">{advice.summary}</p>
              {advice.strengths.length ? (
                <ul className="dr-strengths">
                  {advice.strengths.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <p className="dr-summary">
              {report.adviceError || "Design suggestions are not available for this scan."} The automated checks below
              are complete.
            </p>
          )}
        </div>
        <div className="dr-scores">
          {[mobile, desktop].filter(Boolean).map((scan) => (
            <div key={scan!.strategy} className="dr-score-set">
              <p className="mono">{scan!.strategy === "mobile" ? "Mobile" : "Desktop"}</p>
              <div className="dr-score-grid">
                {SCORE_LABELS.map(([key, label]) => (
                  <ScoreRing key={key} value={scan!.scores[key]} label={label} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="dr-devices" aria-label="Screenshots">
        {desktop?.viewport ? (
          <figure className="dr-device dr-device-desktop">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={desktop.viewport.data} alt={`Desktop view of ${report.url}`} />
            <figcaption className="mono">Desktop</figcaption>
          </figure>
        ) : null}
        {mobile?.viewport ? (
          <figure className="dr-device dr-device-mobile">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mobile.viewport.data} alt={`Mobile view of ${report.url}`} />
            <figcaption className="mono">Mobile</figcaption>
          </figure>
        ) : null}
      </section>

      {advice?.suggestions.length ? (
        <section className="dr-block" aria-labelledby="dr-suggestions-title">
          <div className="dr-block-head">
            <p className="eyebrow">01 / Where to improve</p>
            <h2 id="dr-suggestions-title">Design suggestions</h2>
          </div>
          <ol className="dr-suggestions">
            {advice.suggestions.map((item, index) => {
              const scan: StrategyScan | null = item.viewport === "mobile" ? mobile : desktop ?? mobile;
              const shot = scan?.fullPage;
              return (
                <li key={`${item.section}-${index}`} className="dr-suggestion">
                  {shot ? (
                    <ShotCrop
                      shot={shot}
                      region={regionBand(item.topPercent, item.heightPercent, shot)}
                      label={`${item.section} on ${scan!.strategy}`}
                    />
                  ) : null}
                  <div className="dr-suggestion-body">
                    <div className="dr-tags">
                      <span className="dr-tag is-section">{item.section}</span>
                      <span className={`dr-tag is-${item.priority}`}>{item.priority} priority</span>
                      <span className="dr-tag">{item.viewport === "both" ? "Desktop & mobile" : item.viewport}</span>
                      <span className="dr-tag">{item.category}</span>
                    </div>
                    <p className="dr-problem">{item.problem}</p>
                    <p className="dr-fix">
                      <span className="mono">Suggestion</span>
                      {item.suggestion}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      <section className="dr-block" aria-labelledby="dr-issues-title">
        <div className="dr-block-head">
          <p className="eyebrow">{advice?.suggestions.length ? "02" : "01"} / Automated checks</p>
          <h2 id="dr-issues-title">
            {issues.length ? `${issues.length} issue${issues.length === 1 ? "" : "s"} found` : "No issues found"}
          </h2>
        </div>

        {issues.length ? (
          <div className="dr-filters" role="group" aria-label="Filter issues">
            <button type="button" aria-pressed={group === "all"} onClick={() => setGroup("all")}>
              All <span>{issues.length}</span>
            </button>
            {counts
              .filter((item) => item.count)
              .map((item) => (
                <button key={item.key} type="button" aria-pressed={group === item.key} onClick={() => setGroup(item.key)}>
                  {GROUP_LABELS[item.key]} <span>{item.count}</span>
                </button>
              ))}
          </div>
        ) : (
          <p className="dr-empty">The page passed the responsive, contrast, accessibility, layout and speed checks.</p>
        )}

        <div className="dr-issues">
          {visible.map(({ issue, scan }) => {
            const shot = scan.fullPage;
            const placed = issue.items.filter((item) => item.rect && shot);
            const section = sectionById.get(issue.id);
            return (
              <article key={issue.id} className="dr-issue">
                <header className="dr-issue-head">
                  <div>
                    <div className="dr-tags">
                      <span className={`dr-tag is-group-${issue.group}`}>{GROUP_LABELS[issue.group]}</span>
                      <span className="dr-tag">{issue.strategy}</span>
                      {section ? <span className="dr-tag is-section">{section}</span> : null}
                    </div>
                    <h3>{issue.title}</h3>
                    {issue.description ? <p>{issue.description}</p> : null}
                  </div>
                  {issue.displayValue ? <span className="dr-issue-value mono">{issue.displayValue}</span> : null}
                </header>
                {placed.length ? (
                  <ul className="dr-issue-items">
                    {placed.slice(0, 4).map((item, index) => (
                      <li key={index}>
                        <ShotCrop
                          shot={shot!}
                          region={regionAround(item.rect!, shot!)}
                          highlight={item.rect}
                          label={item.label || issue.title}
                        />
                        <p className="dr-item-where mono">{section || positionLabel(item.rect, shot!.height)}</p>
                        {item.label ? <p className="dr-item-label">{item.label}</p> : null}
                        {item.explanation ? <p className="dr-item-note">{item.explanation}</p> : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
