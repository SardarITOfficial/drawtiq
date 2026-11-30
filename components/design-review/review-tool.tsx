"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeUrl } from "@/lib/design-review/scan";
import { runDesignReview, savedReport, type ReviewStep } from "@/lib/design-review/run";
import type { DesignReport } from "@/lib/design-review/types";
import { ReportView } from "./report-view";

const STEPS: Array<{ key: ReviewStep; label: string }> = [
  { key: "scanning", label: "Loading the site on mobile and desktop" },
  { key: "desktop-done", label: "Checking responsive layout, contrast and speed" },
  { key: "analysing", label: "Reviewing the design" },
];

const ORDER: ReviewStep[] = ["scanning", "mobile-done", "desktop-done", "analysing", "done"];

export type ReviewToolCopy = {
  inputLabel: string;
  placeholder: string;
  button: string;
  note: string;
};

export function ReviewTool({ initialUrl, copy, ai = false }: { initialUrl: string; copy: ReviewToolCopy; ai?: boolean }) {
  const [value, setValue] = useState(initialUrl);
  const [step, setStep] = useState<ReviewStep | null>(null);
  const [scanned, setScanned] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<DesignReport | null>(null);
  const abort = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  const start = useCallback(async (raw: string) => {
    const url = normalizeUrl(raw);
    if (!url) {
      setError("Enter a public website address, for example example.com.");
      return;
    }
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setError(null);
    setReport(null);
    setScanned(new Set());
    setValue(url);
    window.history.replaceState(null, "", `/design-review?url=${encodeURIComponent(url)}`);

    try {
      const result = await runDesignReview(
        url,
        (next) => {
          if (next === "mobile-done" || next === "desktop-done") {
            setScanned((previous) => new Set(previous).add(next));
          }
          setStep((previous) => (previous && ORDER.indexOf(previous) > ORDER.indexOf(next) ? previous : next));
        },
        controller.signal,
        { ai }
      );
      setReport(result);
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (caught) {
      if (controller.signal.aborted) return;
      setError(caught instanceof Error ? caught.message : "The website could not be reviewed.");
    } finally {
      if (abort.current === controller) setStep(null);
    }
  }, [ai]);

  // A link from the chatbot opens the saved report, or starts a new scan.
  useEffect(() => {
    if (!initialUrl) return;
    const url = normalizeUrl(initialUrl);
    const saved = url ? savedReport(url) : null;
    if (saved) setReport(saved);
    else void start(initialUrl);
    return () => abort.current?.abort();
  }, [initialUrl, start]);

  const running = step !== null;
  const stepState = (key: ReviewStep) => {
    if (!step) return "";
    if (key === "scanning") return scanned.size === 2 || ORDER.indexOf(step) >= 3 ? "is-done" : "is-active";
    if (key === "desktop-done") return ORDER.indexOf(step) >= 3 ? "is-done" : scanned.size ? "is-active" : "";
    return step === "analysing" ? "is-active" : step === "done" ? "is-done" : "";
  };

  return (
    <div className="dr-tool">
      <form
        className="dr-form"
        {...{ toolname: "review_website", tooldescription: "Run Drawtiq's free design review on a public website address." }}
        onSubmit={(event) => {
          event.preventDefault();
          void start(value);
        }}
      >
        <label htmlFor="dr-url" className="dr-form-label">{copy.inputLabel}</label>
        <div className="dr-form-row">
          <input
            id="dr-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            placeholder={copy.placeholder}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-describedby="dr-form-note"
            disabled={running}
          />
          <button className="button button-accent" type="submit" disabled={running} aria-busy={running || undefined}>
            {running ? "Checking…" : copy.button} <span aria-hidden="true">{"\u2197\uFE0E"}</span>
          </button>
        </div>
        <p id="dr-form-note" className="dr-form-note">{copy.note}</p>
        {error ? <p className="dr-error" role="alert">{error}</p> : null}
      </form>

      {running ? (
        <ol className="dr-progress" aria-live="polite">
          {STEPS.map((item) => (
            <li key={item.key} className={stepState(item.key)}>
              <span className="dr-progress-dot" aria-hidden="true" />
              {item.label}
            </li>
          ))}
          <li className="dr-progress-note">This usually takes about a minute.</li>
        </ol>
      ) : null}

      <div ref={resultRef}>{report ? <ReportView report={report} /> : null}</div>
    </div>
  );
}
