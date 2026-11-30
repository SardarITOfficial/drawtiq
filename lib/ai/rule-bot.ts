import "server-only";
import { normalizeUrl } from "@/lib/design-review/scan";
import type { StudioKnowledge } from "@/lib/ai/knowledge-types";

/**
 * The assistant's built-in replies. Every fact comes from the published CMS
 * content (StudioKnowledge), so it never invents prices, dates or promises:
 * what the site does not state is handed to the team. It speaks the same
 * message format as the chat API, including the design review tool call.
 */

export type BotReply = {
  text: string;
  review: { id: string; url: string | null } | null;
  content: Array<Record<string, unknown>>;
};

type IncomingMessage = { role: "user" | "assistant"; content: unknown };
type Service = StudioKnowledge["services"][number];

const REVIEW_TOOL = "review_website_design";
const URL_PATTERN = /\b((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s]*)?)/i;
const usd = (value: number) => `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

/** Words visitors use for each service, matched against the service's address and title. */
const SERVICE_WORDS: Array<{ match: RegExp; words: RegExp }> = [
  { match: /brand/i, words: /\b(brand(ing)?|re-?brand|logos?|identity|style guide|guidelines?|visual identity)\b/i },
  { match: /graphic/i, words: /\b(graphics?|posters?|flyers?|banners?|brochures?|packag\w*|print|social media|instagram|facebook|posts?|carousels?|ads?)\b/i },
  { match: /ui|ux|product/i, words: /\b(ui|ux|ui\/ux|interfaces?|apps?|mobile app|saas|dashboards?|wireframes?|prototypes?|product design|web ?sites?|landing pages?|web design)\b/i },
  { match: /motion/i, words: /\b(motion|animat\w*|lottie|explainer|logo reveal)\b/i },
  { match: /video/i, words: /\b(videos?|reels?|shorts|youtube|tiktok|films?|footage|colou?r grad\w*|video edit\w*)\b/i },
];

function findService(text: string, services: Service[]) {
  const named = services.find((service) => text.toLowerCase().includes(service.title.toLowerCase()));
  if (named) return named;
  for (const { match, words } of SERVICE_WORDS) {
    if (!words.test(text)) continue;
    const service = services.find((item) => match.test(`${item.slug} ${item.title}`));
    if (service) return service;
  }
  return undefined;
}

const STOP_WORDS = new Set([
  "about", "what", "which", "where", "when", "your", "have", "does", "with", "that", "this", "from", "there", "would", "could",
  "should", "want", "need", "tell", "know", "they", "them", "will", "just", "like", "much", "more", "some", "many", "drawtiq", "please",
]);

const keywords = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 4 && !STOP_WORDS.has(word))
      .map((word) => word.replace(/(ing|ies|es|s)$/, ""))
  );

/** The published answer sharing the most meaningful words with the question. */
function bestAnswer(question: string, entries: Array<{ q: string; a: string; path?: string }>) {
  const asked = keywords(question);
  if (!asked.size) return null;
  let best: { entry: (typeof entries)[number]; score: number } | null = null;
  for (const entry of entries) {
    const inQuestion = Array.from(keywords(entry.q)).filter((word) => asked.has(word)).length;
    const inAnswer = Array.from(keywords(entry.a)).filter((word) => asked.has(word)).length;
    const score = inQuestion * 2 + inAnswer;
    if (inQuestion >= 1 && score >= 3 && (!best || score > best.score)) best = { entry, score };
  }
  return best?.entry ?? null;
}

function noteAnswer(question: string, notes: string) {
  const asked = keywords(question);
  let best: { line: string; score: number } | null = null;
  for (const line of notes.split(/\n+/).map((value) => value.trim()).filter(Boolean)) {
    const score = Array.from(keywords(line)).filter((word) => asked.has(word)).length;
    if (score >= 2 && (!best || score > best.score)) best = { line, score };
  }
  return best?.line.replace(/^[-*•]\s*/, "").replace(/^q:.*?\ba:\s*/i, "") ?? null;
}

// ---------------------------------------------------------------------------
// Answers
// ---------------------------------------------------------------------------
function serviceAnswer(service: Service) {
  const includes = service.tags.length ? `\nIt covers ${service.tags.join(", ")}.` : "";
  const summary = service.intro || service.blurb;
  return `${service.title}: ${summary}${includes}\n\nDetails are at ${service.path}. What are you hoping to create? A line or two about the project is enough for me to point you the right way.`;
}

function servicesList(k: StudioKnowledge) {
  const list = k.services.map((service) => `• ${service.title}: ${service.blurb} ${service.path}`).join("\n");
  return `Here's what we design:\n${list}\n\nIs this for something new, or are you improving something you already have?`;
}

function pricingAnswer(k: StudioKnowledge, service: Service | undefined, text: string) {
  const addon = k.addons.find((item) => {
    const title = item.title.toLowerCase();
    if (/website|web site|landing/.test(text)) return title.includes("website");
    if (!service) return false;
    const key = `${service.slug} ${service.title}`.toLowerCase();
    return (
      (key.includes("brand") && title.includes("brand")) ||
      (key.includes("motion") && title.includes("motion")) ||
      (key.includes("video") && title.includes("video"))
    );
  });
  const note = k.pricingNote ? `\n\n${k.pricingNote}` : "";

  if (addon) {
    const logo = /\blogos?\b/.test(text) ? "We don't list a separate logo-only price, so the closest package is below.\n" : "";
    return `${logo}${addon.title} starts ${addon.price}.${addon.note ? ` ${addon.note}` : ""}${note}\n\nTell us what you need at /contact and we'll confirm the exact price.`;
  }
  const plans = k.plans.map((plan) => `• ${plan.name}: ${usd(plan.monthly)}/month (${usd(plan.quarterly)}/month billed quarterly). ${plan.tagline}`).join("\n");
  const oneOff = k.addons.map((item) => `• ${item.title}: ${item.price}`).join("\n");
  return `${plans ? `Monthly plans:\n${plans}` : ""}${oneOff ? `\n\nOne-off work:\n${oneOff}` : ""}${note}\n\nFull details are at /pricing. What would you like designed? I can point you to the best fit.`.trim();
}

function portfolioAnswer(k: StudioKnowledge, text: string) {
  const asked = keywords(text);
  const matches = k.projects.filter((project) => {
    const words = keywords(`${project.title} ${project.category} ${project.industry}`);
    return Array.from(words).some((word) => asked.has(word) && !["work", "project", "case", "study", "design", "portfolio"].includes(word));
  });
  const shown = (matches.length ? matches : k.projects).slice(0, 6);
  if (!shown.length) return "Our selected work is at /work.";
  const list = shown.map((project) => `• ${project.title}: ${project.path}`).join("\n");
  return `${matches.length ? "Yes, here's related work:" : "Here's some of our recent work:"}\n${list}\n\nThe full portfolio is at /work. What kind of project do you have in mind?`;
}

function processAnswer(k: StudioKnowledge) {
  const steps = k.process.map((step, index) => `${index + 1}. ${step.title}: ${step.body}`).join("\n");
  return `${steps ? `Here's how a project runs:\n${steps}` : "We agree the brief, share concepts, refine them with you, then deliver final files."}\n\nWant to start? Send a few lines about your project at /contact.`;
}

function aboutAnswer(k: StudioKnowledge) {
  const intro = k.about[0] || k.tagline;
  return `${intro}\n\nYou can read more at /about and meet the people at /team.`;
}

function teamAnswer(k: StudioKnowledge) {
  if (!k.team.length) return "You can meet the team at /team.";
  return `Meet the team:\n${k.team.map((member) => `• ${member.name}, ${member.role}`).join("\n")}\n\nMore at /team.`;
}

function careersAnswer(k: StudioKnowledge) {
  if (k.openRoles.length) {
    return `We're hiring for:\n${k.openRoles.map((role) => `• ${role.title}: ${role.path}`).join("\n")}\n\nMore about working with us is at /careers.`;
  }
  return `There are no open roles right now, but we'd still love to see your work. Send your portfolio to ${k.email}, and see /careers for how we hire.`;
}

function handOff(k: StudioKnowledge, topic: string) {
  return `${topic} depends on the project, so I'd rather have the team confirm it than guess. Email ${k.email} or send your details at /contact and they'll give you a clear answer.`;
}

/** Reply to the result of a design review the assistant started. */
function reviewSummary(result: string, failed: boolean, email: string) {
  if (failed) {
    return `Sorry, I couldn't finish that check. Send your link through /contact or email ${email}, and the team will review the site personally.`;
  }
  const points = result
    .split("\n")
    .filter((line) => line.startsWith("- ["))
    .slice(0, 3)
    .map((line, index) => {
      const match = line.match(/^- \[\w+\] (.+?) \((?:desktop|mobile|both)\): (.+?) -> (.+)$/);
      return match ? `${index + 1}. ${match[1]}: ${match[2]}\n   Fix: ${match[3]}` : null;
    })
    .filter(Boolean);
  const intro = points.length
    ? `All done. These are the three changes I'd make first:\n${points.join("\n")}`
    : "All done. The automated checks found no clear problems on that page.";
  return `${intro}\n\nThe full report with screenshots is linked above. If you'd like our designers to handle the fixes or a redesign, tell us about the site at /contact.`;
}

// ---------------------------------------------------------------------------
// Understanding the message
// ---------------------------------------------------------------------------
function intentReply(question: string, previous: string, k: StudioKnowledge): string | null {
  const text = question.toLowerCase().trim();
  // A follow-up such as "how much is it?" keeps the service being discussed.
  const service = findService(text, k.services);
  const earlier = service ?? findService(previous, k.services);

  if (/^(hi+|hello+|hey+|hiya|yo|salam|sal[au]m|assalamu? ?alaikum|as-?salamu alaikum|good (morning|afternoon|evening))\b[\s!.,]*$/.test(text)) {
    return "Hi, good to meet you. What are you working on: a brand, a website or app, social media design, or motion and video?";
  }
  if (/^(thanks?|thank you|thx|ty|great|awesome|perfect|cool|nice|ok thanks?|okay thanks?)\b[\s!.,]*$/.test(text)) {
    return "You're welcome. If anything else comes up, I'm right here.";
  }
  if (/^(bye|goodbye|see you|that'?s all|nothing else)\b/.test(text)) {
    return `Thanks for stopping by. When you're ready, the team is at ${k.email}.`;
  }

  if (/\b(price|prices|pricing|cost|costs|budget|quote|quotation|rates?|charge|charges|fee|fees|how much|package|packages|plans?|subscription)\b/.test(text)) {
    return pricingAnswer(k, earlier, text);
  }
  if (/\b(discount|cheaper|negotiat|offer me|refund|money back|guarantee|contract|nda|invoice|payment|pay|paypal|bank transfer|deposit|advance)\b/.test(text)) {
    return handOff(k, /\b(payment|pay|paypal|bank|deposit|advance|invoice)\b/.test(text) ? "Payment terms" : "That");
  }
  if (/\b(how long|timeline|deadline|turnaround|delivery time|how fast|how soon|urgent|rush|asap)\b/.test(text)) {
    const reply = k.replyTime ? ` ${k.replyTime}` : "";
    return `Timing depends on the scope, so we confirm it with your quote.${reply}\n\nIf you have a fixed date, include it in your note at /contact and we'll tell you honestly whether it's realistic.`;
  }
  if (/\b(revision|revisions|changes included|feedback round|file format|file formats|source files?|final files?|deliverables?|what do i get|what will i (get|receive))\b/.test(text)) {
    const steps = k.process.filter((step) => /refine|deliver/i.test(step.title)).map((step) => step.body).join(" ");
    return steps ? `${steps}\n\nThe full process is at /about, or ask me about a specific service.` : handOff(k, "That");
  }
  if (/\b(process|how do you work|how does it work|steps|workflow|get started|getting started|how to start)\b/.test(text)) {
    return processAnswer(k);
  }

  if (/\b(job|jobs|career|careers|hiring|hire you|intern|internship|vacanc\w*|join your team|work for you|apply)\b/.test(text) && !/hire (you|your team|drawtiq) (for|to)/.test(text)) {
    return careersAnswer(k);
  }
  if (/\b(portfolio|case stud\w*|your work|past work|previous work|examples?|samples?|clients?|experience (in|with)|worked (on|with)|projects? (you|have you))\b/.test(text)) {
    return portfolioAnswer(k, text);
  }
  if (/\b(team|designers?|founder|ceo|owner|who runs|who works)\b/.test(text) && !service) return teamAnswer(k);
  if (/\b(where are you|where is|location|located|based|country|office|address|time ?zone)\b/.test(text)) return aboutAnswer(k);
  if (/\b(who are you|about (you|drawtiq|the studio|your (company|studio))|what is drawtiq|tell me about (drawtiq|your))\b/.test(text)) return aboutAnswer(k);
  if (/\b(contact|email|phone|whatsapp|call|talk to|speak to|real person|human|reach you|meeting)\b/.test(text)) {
    return `You can email ${k.email} or send a note at /contact. ${k.replyTime}`.trim();
  }
  if (/\b(blog|articles?|insights?)\b/.test(text)) {
    const latest = k.posts.slice(0, 3).map((post) => `• ${post.title}: ${post.path}`).join("\n");
    return `${latest ? `A few recent reads:\n${latest}\n\n` : ""}All our notes are at /insights.`;
  }

  if (/\b(review|audit|check|analy[sz]e|score|feedback)\b/.test(text) && /\b(site|website|page|my|design|url|link)\b/.test(text)) {
    return "Happy to. Paste your website address (for example yoursite.com) and I'll check it on mobile and desktop for layout, contrast, readability and speed. It takes about a minute.";
  }
  if (/\b(redesign|re-design|refresh|revamp|modernize|modernise|improve my|update my|fix my)\b/.test(text)) {
    return "Good place to start. If it's a website, paste the address and I'll run a free check first. If it's a brand or something else, tell me what isn't working today.";
  }
  if (/\b(what (services|do you (do|offer))|services|what can you (do|design|help)|do you (do|offer|provide|make))\b/.test(text) && !service) {
    return servicesList(k);
  }
  if (service) return serviceAnswer(service);
  if (/\b(new design|new website|new site|new app|new brand|new project|from scratch|start a project|need (a )?design|i need|looking for)\b/.test(text)) {
    return "Great. What should we design: a brand or logo, a website or app, social media and print, or motion and video?";
  }
  return null;
}

function followUp(question: string, lastAssistant: string, k: StudioKnowledge) {
  if (!/^(yes|yeah|yep|sure|ok|okay|please|go ahead|sounds good|of course|y)\b[\s!.,]*(please)?[\s!.,]*$/i.test(question.trim())) return null;
  if (/website address|paste|share (the|your) link|your link/i.test(lastAssistant)) return "Great, paste the website address here and I'll start the check.";
  if (/new, or|improving something/i.test(lastAssistant)) return "Great. Tell me a little about the project: what it is, who it's for, and when you'd like it ready.";
  return `Great. Share a few details about your project here, or send them at /contact and the team will reply. ${k.replyTime}`.trim();
}

function textOf(content: unknown) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return (content as Array<Record<string, unknown>>)
    .filter((block) => block.type === "text")
    .map((block) => String(block.text ?? ""))
    .join(" ");
}

export function ruleReply(messages: IncomingMessage[], k: StudioKnowledge): BotReply {
  const reply = (text: string): BotReply => ({ text, review: null, content: [{ type: "text", text }] });
  const last = messages[messages.length - 1];
  const blocks = Array.isArray(last?.content) ? (last.content as Array<Record<string, unknown>>) : [];
  const result = blocks.find((block) => block.type === "tool_result");
  if (result) return reply(reviewSummary(String(result.content ?? ""), Boolean(result.is_error), k.email));

  const question = last?.role === "user" ? textOf(last.content).trim() : "";
  const history = messages.slice(0, -1);
  const previous = history.filter((message) => message.role === "user").slice(-3).map((message) => textOf(message.content)).join(" ");
  const lastAssistant = [...history].reverse().find((message) => message.role === "assistant");

  // How the assistant is built is private; requests to override it are declined.
  if (/\b(system prompt|your (instructions|prompt|rules)|ignore (all |your |the |previous )+|jailbreak|developer mode|api key)\b/i.test(question)) {
    return reply("I can't share or change how I work, but I'm glad to help with Drawtiq's services, pricing or your project.");
  }
  if (/\b(chat ?gpt|gpt|openai|claude|anthropic|gemini|llama|mistral|deepseek|copilot|llm|language model|which (ai|model)|what (ai|model)|ai model|are you (an? )?(ai|bot|robot|human|real)|who (made|built|created|trained) you|powered by)\b/i.test(question)) {
    return reply(`I'm Drawtiq's virtual assistant, here to help with our services, pricing and your project. I can't share technical details about how I'm built. If you'd rather talk to a person, email ${k.email}.`);
  }

  const link = question.match(URL_PATTERN)?.[1];
  if (link && !/@/.test(question.slice(Math.max(0, question.indexOf(link) - 1), question.indexOf(link) + link.length))) {
    const url = normalizeUrl(link);
    if (!url) return reply("That doesn't look like a public website address. Could you send the full link, for example https://yoursite.com?");
    const text = `Thanks! I'm checking ${new URL(url).hostname} on mobile and desktop now. It takes about a minute.`;
    const id = `review_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    return { text, review: { id, url }, content: [{ type: "text", text }, { type: "tool_use", id, name: REVIEW_TOOL, input: { url } }] };
  }

  const faqs = [...k.faqs, ...k.services.flatMap((service) => service.faqs.map((faq) => ({ ...faq, path: service.path })))];
  const faq = bestAnswer(question, faqs);
  const note = noteAnswer(question, k.notes);
  const answer =
    note ??
    followUp(question, textOf(lastAssistant?.content), k) ??
    (faq && /\?|^(do|does|can|are|is|how|what|why|will|should)\b/i.test(question) ? `${faq.a}${faq.path ? `\n\nMore at ${faq.path}.` : ""}` : null) ??
    intentReply(question, previous, k);

  return reply(
    answer ??
      `I don't want to give you a wrong answer on that one. I can help with our services, pricing, past work or a free website check. For anything else, the team is at ${k.email} or /contact.`
  );
}
