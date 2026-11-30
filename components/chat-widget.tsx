"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ChatbotCopy } from "@/lib/ai/chatbot-copy";
import { reportDigest, runDesignReview, type ReviewStep } from "@/lib/design-review/run";
import type { DesignReport } from "@/lib/design-review/types";

/** Messages in the Claude API format, echoed back to /api/chat unchanged. */
type ApiMessage = { role: "user" | "assistant"; content: unknown };

type ReviewState = {
  url: string;
  step: ReviewStep;
  report?: DesignReport;
  error?: string;
};

type UiMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  review?: ReviewState;
  error?: boolean;
};

const STEP_LABELS: Partial<Record<ReviewStep, string>> = {
  scanning: "Loading the site on mobile and desktop…",
  "mobile-done": "Mobile scan done, finishing desktop…",
  "desktop-done": "Desktop scan done, finishing mobile…",
  analysing: "Reviewing the design…",
};

let counter = 0;
const nextId = () => `m${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Turns links in a reply into anchors; site links stay in the same tab. */
function linkify(text: string): ReactNode[] {
  const parts = text.split(/((?:https?:\/\/[^\s)]+)|(?:\s\/[a-z][\w\-/?=&%.]*))/gi);
  return parts.map((part, index) => {
    if (!part) return null;
    const trimmed = part.trim();
    if (/^https?:\/\//i.test(trimmed) || /^\/[a-z]/i.test(trimmed)) {
      const clean = trimmed.replace(/[.,!?]+$/, "");
      const tail = trimmed.slice(clean.length);
      let href = clean;
      try {
        const parsed = new URL(clean, window.location.origin);
        if (parsed.origin === window.location.origin) href = parsed.pathname + parsed.search;
      } catch {
        return <Fragment key={index}>{part}</Fragment>;
      }
      const internal = href.startsWith("/");
      return (
        <Fragment key={index}>
          {part.startsWith(" ") ? " " : ""}
          {internal ? (
            <Link href={href}>{clean.replace(/^https?:\/\/[^/]+/, "") || "/"}</Link>
          ) : (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow">{clean}</a>
          )}
          {tail}
        </Fragment>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function ReviewCard({ review }: { review: ReviewState }) {
  const host = review.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (review.error) {
    return (
      <div className="cb-review is-error">
        <p className="cb-review-title">Couldn&apos;t check {host}</p>
        <p>{review.error}</p>
      </div>
    );
  }
  if (!review.report) {
    return (
      <div className="cb-review is-running" aria-live="polite">
        <p className="cb-review-title">Checking {host}</p>
        <p className="cb-review-step">
          <span className="cb-spinner" aria-hidden="true" />
          {STEP_LABELS[review.step] ?? "Working…"}
        </p>
        <p className="cb-review-hint">This takes about a minute.</p>
      </div>
    );
  }
  const { report } = review;
  return (
    <div className="cb-review">
      <p className="cb-review-title">{host}</p>
      <div className="cb-review-scores">
        {report.scans.map((scan) => (
          <span key={scan.strategy}>
            <b className="mono">{scan.strategy}</b>
            Accessibility {scan.scores.accessibility ?? "–"} · Speed {scan.scores.performance ?? "–"}
          </span>
        ))}
      </div>
      {report.advice ? (
        <ul className="cb-review-list">
          {report.advice.suggestions.slice(0, 3).map((item, index) => (
            <li key={index}>
              <b>{item.section}:</b> {item.problem}
            </li>
          ))}
        </ul>
      ) : null}
      <Link className="cb-review-link" href={`/design-review?url=${encodeURIComponent(report.url)}`}>
        Open full report with images {"\u2197\uFE0E"}
      </Link>
    </div>
  );
}

export function ChatWidget({ copy, ai = false }: { copy: ChatbotCopy; ai?: boolean }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const history = useRef<ApiMessage[]>([]);
  // Groups this chat's turns in the admin; a new chat gets a new id.
  const session = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const update = useCallback((id: string, patch: Partial<UiMessage> | ((message: UiMessage) => Partial<UiMessage>)) => {
    setMessages((previous) =>
      previous.map((message) =>
        message.id === id ? { ...message, ...(typeof patch === "function" ? patch(message) : patch) } : message
      )
    );
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /** One model turn; runs the design review when the model asks for it, then continues. */
  const turn = useCallback(async (): Promise<void> => {
    const replyId = nextId();
    setMessages((previous) => [...previous, { id: replyId, role: "assistant", text: "" }]);

    let response: Response;
    try {
      response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.current, session: (session.current ??= crypto.randomUUID()) }),
      });
    } catch {
      update(replyId, { text: "I couldn't connect. Please check your connection and try again.", error: true });
      return;
    }
    if (!response.ok || !response.body) {
      const json = await response.json().catch(() => null);
      update(replyId, { text: json?.error || "Something went wrong. Please try again.", error: true });
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let final: { content: unknown; review: { id: string; url: string | null } | null } | null = null;

    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.t === "text") update(replyId, (message) => ({ text: message.text + event.v }));
        else if (event.t === "error") update(replyId, { text: event.message, error: true });
        else if (event.t === "final") final = { content: event.content, review: event.review };
      }
    }
    if (!final) {
      update(replyId, (message) => (message.text ? {} : { text: "The reply was cut off. Please try again.", error: true }));
      return;
    }

    history.current.push({ role: "assistant", content: final.content });
    if (!final.review) {
      update(replyId, (message) => (message.text ? {} : { text: "Sorry, could you say that another way?" }));
      return;
    }

    const { id: toolUseId, url } = final.review;
    let result: string;
    let isError = false;
    if (!url) {
      result = "That is not a valid public website address. Ask the visitor for the full link.";
      isError = true;
    } else {
      update(replyId, { review: { url, step: "scanning" } });
      try {
        const report = await runDesignReview(
          url,
          (step) => update(replyId, (message) => ({ review: { ...(message.review as ReviewState), step } })),
          undefined,
          { ai }
        );
        update(replyId, { review: { url, step: "done", report } });
        result = reportDigest(report);
      } catch (error) {
        const message = error instanceof Error ? error.message : "The website could not be checked.";
        update(replyId, { review: { url, step: "done", error: message } });
        result = `The review failed: ${message}`;
        isError = true;
      }
    }
    history.current.push({
      role: "user",
      content: [{ type: "tool_result", tool_use_id: toolUseId, content: result.slice(0, 8000), is_error: isError }],
    });
    await turn();
  }, [ai, update]);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim().slice(0, 2000);
      if (!message || busy) return;
      setInput("");
      setBusy(true);
      setMessages((previous) => [...previous, { id: nextId(), role: "user", text: message }]);
      history.current.push({ role: "user", content: message });
      try {
        await turn();
      } finally {
        setBusy(false);
        inputRef.current?.focus();
      }
    },
    [busy, turn]
  );

  const reset = () => {
    history.current = [];
    session.current = null;
    setMessages([]);
    setInput("");
  };

  if (!copy.enabled) return null;

  return (
    <>
      <button
        type="button"
        className={`cb-launcher${open ? " is-open" : ""}`}
        aria-label={open ? "Close chat" : `Open chat: ${copy.title}`}
        aria-expanded={open}
        aria-controls="cb-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">{open ? "×" : "✦"}</span>
      </button>

      <div id="cb-panel" className={`cb-panel${open ? " is-open" : ""}`} role="dialog" aria-label={copy.title} hidden={!open}>
        <header className="cb-head">
          <span className="cb-avatar" aria-hidden="true">✦</span>
          <div>
            <p className="cb-title">{copy.title}</p>
            <p className="cb-status">
              <span className="status-dot"></span>
              {copy.status}
            </p>
          </div>
          {messages.length ? (
            <button type="button" className="cb-reset" onClick={reset} disabled={busy}>
              New chat
            </button>
          ) : null}
        </header>

        <div className="cb-list" ref={listRef} aria-live="polite">
          <div className="cb-msg is-assistant">
            <p>{copy.greeting}</p>
          </div>
          {messages.map((message) =>
            message.text || message.review || message.role === "user" ? (
              <div key={message.id} className={`cb-msg is-${message.role}${message.error ? " is-error" : ""}`}>
                {message.text ? <p>{message.role === "assistant" ? linkify(message.text) : message.text}</p> : null}
                {message.review ? <ReviewCard review={message.review} /> : null}
              </div>
            ) : (
              <div key={message.id} className="cb-msg is-assistant is-typing" aria-label="Typing">
                <span /><span /><span />
              </div>
            )
          )}
          {!messages.length && copy.quickReplies.length ? (
            <div className="cb-quick">
              {copy.quickReplies.map((reply) => (
                <button key={reply} type="button" onClick={() => void send(reply)}>
                  {reply}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <form
          className="cb-form"
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
        >
          <label htmlFor="cb-input" className="sr-only">Message</label>
          <textarea
            id="cb-input"
            ref={inputRef}
            rows={1}
            value={input}
            maxLength={2000}
            placeholder={copy.placeholder}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(input);
              }
            }}
          />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Send">
            ↑
          </button>
        </form>
      </div>
    </>
  );
}
