import "server-only";
import { normalizeUrl } from "@/lib/design-review/scan";
import type { PublicService } from "@/lib/content/types";

/**
 * Free chat replies with no AI: keyword intents, the studio's services, and
 * the admin "knowledge" notes. It speaks the same message format as Claude,
 * including the design review tool call, so the chat widget treats both alike.
 */

export type BotContext = {
  email: string;
  services: PublicService[];
  /** Admin notes, one fact per line or paragraph. */
  knowledge: string;
};

export type BotReply = {
  text: string;
  review: { id: string; url: string | null } | null;
  content: Array<Record<string, unknown>>;
};

type IncomingMessage = { role: "user" | "assistant"; content: unknown };

const REVIEW_TOOL = "review_website_design";

const STOP_WORDS = new Set([
  "about", "what", "which", "where", "when", "your", "have", "does", "with", "that", "this", "from", "there",
  "would", "could", "should", "want", "need", "tell", "know", "they", "them", "will", "just", "like", "much",
]);

const URL_PATTERN = /\b((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s]*)?)/i;

// Short words must match whole ("hi" not "history"); longer ones also match as a prefix.
const has = (text: string, words: string[]) =>
  words.some((word) => new RegExp(`\\b${word}${word.length <= 3 ? "\\b" : ""}`, "i").test(text));

const keywords = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 4 && !STOP_WORDS.has(word))
  );

/** The admin note that shares the most words with the question, if any shares at least two. */
function knowledgeAnswer(question: string, knowledge: string) {
  const asked = keywords(question);
  let best: { line: string; score: number } | null = null;
  for (const line of knowledge.split(/\n+/).map((value) => value.trim()).filter(Boolean)) {
    const score = Array.from(keywords(line)).filter((word) => asked.has(word)).length;
    if (score >= 2 && (!best || score > best.score)) best = { line, score };
  }
  return best?.line.replace(/^[-*•]\s*/, "").replace(/^q:.*?\ba:\s*/i, "") ?? null;
}

function serviceAnswer(question: string, services: PublicService[]) {
  const text = question.toLowerCase();
  return services.find((service) =>
    [service.title, ...service.tags].some((name) => name.length > 2 && text.includes(name.toLowerCase()))
  );
}

/** Reply to the result of a design review the bot started. */
function reviewSummary(result: string, failed: boolean, email: string) {
  if (failed) {
    return `I couldn't check that site: ${result.replace(/^The review failed:\s*/, "")} You can try again in a minute, send another link, or email ${email} and we'll take a look ourselves.`;
  }
  const points = result
    .split("\n")
    .filter((line) => line.startsWith("- ["))
    .slice(0, 3)
    .map((line, index) => {
      const match = line.match(/^- \[\w+\] (.+?) \((?:desktop|mobile|both)\): (.+?) -> /);
      return match ? `${index + 1}. ${match[1]}: ${match[2]}` : null;
    })
    .filter(Boolean);
  const intro = points.length
    ? `Done! Here's what stood out:\n${points.join("\n")}`
    : "Done! The automated checks found no clear problems on that page. Nice work.";
  return `${intro}\n\nThe full report with screenshots is linked above. Want us to fix these or redesign the site? Tell us about it at /contact, or email ${email}.`;
}

function intentReply(question: string, { email, services }: BotContext) {
  const text = question.toLowerCase();
  const service = serviceAnswer(text, services);

  if (has(text, ["redesign", "refresh", "revamp", "improve my", "update my"])) {
    return "A redesign, great. Share your current website address (for example yoursite.com) and I'll run a free design check on mobile and desktop, then show you what to improve.";
  }
  if (has(text, ["review", "audit", "check", "feedback", "analy", "score"])) {
    return "Happy to check it. Paste your website address (for example yoursite.com) and I'll look at responsive layout, contrast, readability and speed. It takes about a minute.";
  }
  if (has(text, ["price", "pricing", "cost", "budget", "quote", "rate", "charge", "expensive", "cheap", "how much"])) {
    return `Our packages and starting prices are at /pricing. Every project is a little different, so for an exact quote tell us what you need at /contact or email ${email}.`;
  }
  if (service && !has(text, ["services", "what do you", "offer"])) {
    return `${service.title}: ${service.blurb || "one of our core services."} More details at ${service.detailPath}. Want to start a project? Tell us about it at /contact.`;
  }
  if (has(text, ["new design", "new website", "new site", "new app", "new brand", "from scratch", "start a project", "new project", "build", "make a"])) {
    return "Exciting! What are you planning: a website, an app, a brand identity, or motion and video? Tell us a little about it at /contact and we'll reply within two working days with a few questions and a clear next step.";
  }
  if (has(text, ["service", "offer", "what do you do", "what can you", "help with", "speciali"])) {
    const list = services.length
      ? services.map((item) => `• ${item.title}: ${item.detailPath}`).join("\n")
      : "• UI/UX and product design\n• Brand identity\n• Graphic design\n• Motion design\n• Video editing\n• Web development";
    return `Here's what we do:\n${list}\n\nAre you planning something new, or a redesign of something you already have?`;
  }
  if (has(text, ["how long", "timeline", "deadline", "turnaround", "weeks", "process", "how do you work", "steps"])) {
    return "It depends on the scope: a brand identity or a small site usually takes a few weeks, a larger product longer. We start with a short call, agree on scope and timeline, then share work at every step. Tell us your deadline at /contact and we'll say honestly whether it's realistic.";
  }
  if (has(text, ["portfolio", "work", "case stud", "project", "example", "clients"])) {
    return "You can see selected projects at /work, each with a case study of the problem and how we solved it.";
  }
  if (has(text, ["job", "career", "hiring", "intern", "vacanc", "join"])) {
    return "Open roles are listed at /careers. If nothing fits right now, you can still send us your portfolio.";
  }
  if (has(text, ["about", "who are", "team", "studio", "drawtiq", "location", "based"])) {
    return "Drawtiq is a small design studio: strategy, interface, identity and motion, designed together by one senior team, so you work directly with the people doing the work. More at /about and /team.";
  }
  if (has(text, ["contact", "email", "phone", "call", "talk", "reach", "meet", "whatsapp"])) {
    return `You can email us at ${email} or send a project note at /contact. A real person reads every message and usually replies within two working days.`;
  }
  if (has(text, ["blog", "article", "insight", "read"])) {
    return "Our notes on design and product thinking are at /insights.";
  }
  if (has(text, ["thank", "thanks", "great", "awesome", "perfect", "cool"])) {
    return "You're welcome! Anything else I can help with? I can also check your website for free if you share the link.";
  }
  if (has(text, ["hello", "hi", "hey", "salam", "good morning", "good evening"])) {
    return "Hi! Are you planning a new design, or a redesign of something you already have? If you have a website, share the link and I'll check it for you.";
  }
  return null;
}

function lastUserText(messages: IncomingMessage[]) {
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user") return { text: "", toolResult: null };
  if (typeof last.content === "string") return { text: last.content, toolResult: null };
  const blocks = Array.isArray(last.content) ? (last.content as Array<Record<string, unknown>>) : [];
  const result = blocks.find((block) => block.type === "tool_result");
  if (result) return { text: "", toolResult: { content: String(result.content ?? ""), failed: Boolean(result.is_error) } };
  return { text: blocks.filter((block) => block.type === "text").map((block) => String(block.text ?? "")).join(" "), toolResult: null };
}

export function ruleReply(messages: IncomingMessage[], context: BotContext): BotReply {
  const { text: question, toolResult } = lastUserText(messages);
  const reply = (text: string): BotReply => ({ text, review: null, content: [{ type: "text", text }] });

  if (toolResult) return reply(reviewSummary(toolResult.content, toolResult.failed, context.email));

  const link = question.match(URL_PATTERN)?.[1];
  if (link && !/@/.test(question.slice(Math.max(0, question.indexOf(link) - 1), question.indexOf(link)))) {
    const url = normalizeUrl(link);
    if (!url) {
      return reply("That doesn't look like a public website address. Could you send the full link, for example https://yoursite.com?");
    }
    const host = new URL(url).hostname;
    const text = `Thanks! I'm checking ${host} on mobile and desktop now. It takes about a minute.`;
    const id = `toolu_free_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    return {
      text,
      review: { id, url },
      content: [{ type: "text", text }, { type: "tool_use", id, name: REVIEW_TOOL, input: { url } }],
    };
  }

  const answer = knowledgeAnswer(question, context.knowledge) ?? intentReply(question, context);
  return reply(
    answer ??
      `I'm not sure about that one. I can tell you about our services, check your website for free if you share the link, or you can reach the team at ${context.email} or /contact.`
  );
}
