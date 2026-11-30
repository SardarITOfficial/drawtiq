import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/** Model used by the chatbot and the design review. */
export const CLAUDE_MODEL = "claude-opus-5-5";

/**
 * Re-runs a declined request on Anthropic's recommended fallback model,
 * server-side, instead of returning the refusal.
 */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

let client: Anthropic | null = null;

/**
 * Server-only Claude client. ANTHROPIC_API_KEY lives in the hosting
 * environment and never reaches the browser. Returns null when the key is not
 * configured, so the features can say so instead of failing.
 */
/** True when a Claude key is set; otherwise the free rule-based features run. */
export function aiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function getClaude(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) return null;
  client ??= new Anthropic();
  return client;
}

/** A user-facing message for an error thrown by a Claude request. */
export function claudeErrorMessage(error: unknown): { status: number; message: string } {
  if (error instanceof Anthropic.RateLimitError) {
    return { status: 429, message: "The assistant is busy right now. Please try again in a minute." };
  }
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return { status: 503, message: "The assistant is not set up correctly yet." };
  }
  if (error instanceof Anthropic.BadRequestError) {
    return { status: 400, message: "That request could not be processed." };
  }
  if (error instanceof Anthropic.APIError) {
    return { status: 502, message: "The assistant is temporarily unavailable. Please try again." };
  }
  return { status: 500, message: "Something went wrong. Please try again." };
}
