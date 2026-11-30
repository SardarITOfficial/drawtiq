import "server-only";

import { cache } from "react";
import { getCareersProcess, getCareersRoles, type CareersRole } from "./cms";
import { isCmsV2 } from "./cms-version";

/** A job as the careers list, job page, and apply page use it. */
export type CareerRole = {
  id: string | null;
  slug: string;
  title: string;
  meta: string | null;
  summary: string;
  location: string | null;
  employmentType: string | null;
  description: string[];
  responsibilities: string[];
  requirements: string[];
  niceToHave: string[];
  isOpen: boolean;
};

export type HiringStep = { n: string; title: string; body: string };

/** Built-in roles, used when the CMS has none. */
const FALLBACK_ROLES: Array<Pick<CareersRole, "title" | "meta" | "body">> = [
  {
    title: "Senior Product Designer",
    meta: "Full-time · Remote (EU/US overlap)",
    body: "Lead end-to-end product design for our partners — from research and flows to polished, motion-ready interfaces.",
  },
  {
    title: "Brand Designer",
    meta: "Full-time · Remote",
    body: "Shape identities and systems that hold together across products, campaigns, and the everyday details.",
  },
  {
    title: "Motion Designer",
    meta: "Contract · Remote",
    body: "Bring brands and interfaces to life with motion that explains, guides, and delights.",
  },
  {
    title: "Video Editor",
    meta: "Contract · Remote",
    body: "Cut story-first films and social edits from the first assembly through colour, sound, and delivery.",
  },
  {
    title: "Design Engineer",
    meta: "Full-time · Remote",
    body: "Build the front-ends our designers imagine — accessible, fast, and animated with real craft.",
  },
];

type RoleDetail = Pick<CareerRole, "description" | "responsibilities" | "requirements" | "niceToHave">;

/**
 * Default job page content for the built-in roles, by slug. Used until the
 * admin fills in the role's own detail fields, so a job page is never empty.
 */
const FALLBACK_ROLE_DETAILS: Record<string, RoleDetail> = {
  "senior-product-designer": {
    description: [
      "You will own product design for a small number of partner teams at a time, from the first research conversation to the last pixel of the shipped interface.",
      "You will work closely with our design engineers and motion designers, so the work you design is the work that ships.",
    ],
    responsibilities: [
      "Lead discovery: interviews, audits, and mapping the problem with the partner team",
      "Design flows, wireframes, and high-fidelity, motion-ready interfaces",
      "Build and extend design systems that teams can actually maintain",
      "Present work clearly and make confident, well-argued design decisions",
      "Review builds with engineers and push for quality until launch",
    ],
    requirements: [
      "5+ years designing digital products, with shipped work you can walk us through",
      "Strong interaction, visual, and systems design skills",
      "Fluency in Figma and comfort prototyping interactions",
      "Clear written and spoken English for remote collaboration",
    ],
    niceToHave: [
      "Experience with motion or front-end code",
      "Background working in a studio or agency",
    ],
  },
  "brand-designer": {
    description: [
      "You will shape brand identities that hold together everywhere: products, campaigns, packaging, and the small everyday details.",
    ],
    responsibilities: [
      "Develop brand strategy into identity concepts, logos, and visual systems",
      "Create guidelines and toolkits that partner teams can use with confidence",
      "Apply identities across digital, print, and social touchpoints",
      "Collaborate with motion and product designers on brand expression",
    ],
    requirements: [
      "3+ years of brand or identity design experience",
      "A portfolio showing complete identity systems, not just logos",
      "Strong typography, layout, and colour judgement",
    ],
    niceToHave: [
      "Illustration, lettering, or 3D skills",
      "Experience with motion branding",
    ],
  },
  "motion-designer": {
    description: [
      "You will bring brands and interfaces to life with motion that explains, guides, and delights, from product micro-interactions to launch films.",
    ],
    responsibilities: [
      "Design and animate brand motion systems, product animations, and social content",
      "Storyboard and pitch motion concepts with the team",
      "Deliver production-ready files for web, product, and video",
    ],
    requirements: [
      "3+ years of motion design experience",
      "Expert After Effects skills and a strong sense of timing",
      "A reel that shows both brand and UI motion",
    ],
    niceToHave: [
      "Cinema 4D, Blender, or Rive experience",
      "Lottie or code-based animation experience",
    ],
  },
  "video-editor": {
    description: [
      "You will cut story-first films and social edits, from the first assembly through colour, sound, and final delivery.",
    ],
    responsibilities: [
      "Edit brand films, case-study videos, and social cut-downs",
      "Shape story and pacing with the creative lead",
      "Handle colour, sound mix, captions, and exports for every platform",
    ],
    requirements: [
      "3+ years of professional editing experience",
      "Expert Premiere Pro or DaVinci Resolve skills",
      "A reel that shows storytelling, not just effects",
    ],
    niceToHave: [
      "Motion graphics skills",
      "Colour grading experience",
    ],
  },
  "design-engineer": {
    description: [
      "You will build the front-ends our designers imagine: accessible, fast, and animated with real craft.",
    ],
    responsibilities: [
      "Build marketing sites and product interfaces with React and Next.js",
      "Implement motion and interaction with care for performance",
      "Turn design systems into reusable, well-documented components",
      "Own accessibility, Core Web Vitals, and cross-browser quality",
    ],
    requirements: [
      "3+ years of front-end engineering experience",
      "Strong TypeScript, React, and CSS skills",
      "An eye for design detail and motion",
    ],
    niceToHave: [
      "GSAP, Framer Motion, or WebGL experience",
      "Headless CMS and Supabase experience",
    ],
  },
};

export const FALLBACK_HIRING_STEPS: HiringStep[] = [
  { n: "01", title: "Say hello", body: "Send your portfolio and a short note about the work you love to make." },
  { n: "02", title: "A real conversation", body: "A relaxed call about your experience, your goals, and how we might work together." },
  { n: "03", title: "A small challenge", body: "A paid, time-boxed exercise that reflects the work — never free labour." },
  { n: "04", title: "Meet the studio", body: "Talk with the people you would work with, ask anything, and get a decision quickly." },
];

export function roleSlug(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "role";
}

function lines(value: unknown): string[] {
  return typeof value === "string"
    ? value.split(/\r?\n/).map((line) => line.replace(/^[-•*]\s*/, "").trim()).filter(Boolean)
    : [];
}

function paragraphs(value: unknown): string[] {
  return typeof value === "string"
    ? value.split(/\r?\n\s*\r?\n/).map((paragraph) => paragraph.trim()).filter(Boolean)
    : [];
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** "Full-time · Remote (EU/US overlap)" -> type "Full-time", location "Remote (EU/US overlap)". */
function splitMeta(meta: string | null) {
  const [type, ...rest] = (meta ?? "").split("·").map((part) => part.trim());
  return { type: type || null, location: rest.join(" · ") || null };
}

function toCareerRole(row: Partial<CareersRole> & Record<string, unknown>, v2 = false): CareerRole {
  const title = text(row.title) ?? "Open role";
  // In v2 the card line is built from the type and location fields; the
  // separate `meta` text is no longer read.
  const type = text(row.employment_type);
  const place = text(row.location);
  const meta = v2 ? [type, place].filter(Boolean).join(" · ") || null : text(row.meta);
  const fromMeta = splitMeta(v2 ? null : meta);
  const slug = text(row.slug) ?? roleSlug(title);
  const description = paragraphs(row.description);
  const responsibilities = lines(row.responsibilities);
  const requirements = lines(row.requirements);
  const niceToHave = lines(row.nice_to_have);
  // Built-in content only fills a role whose detail fields are all empty, so
  // admin-entered content is never mixed with defaults.
  const fallback =
    !v2 && description.length + responsibilities.length + requirements.length + niceToHave.length === 0
      ? FALLBACK_ROLE_DETAILS[slug]
      : undefined;
  return {
    id: typeof row.id === "string" ? row.id : null,
    slug,
    title,
    meta,
    summary: text(row.body) ?? "",
    location: place ?? fromMeta.location,
    employmentType: type ?? fromMeta.type,
    description: fallback?.description ?? description,
    responsibilities: fallback?.responsibilities ?? responsibilities,
    requirements: fallback?.requirements ?? requirements,
    niceToHave: fallback?.niceToHave ?? niceToHave,
    isOpen: row.is_open !== false,
  };
}

/** Visible roles from the CMS, or the built-in list when it has none. */
export const getCareerRoles = cache(async (): Promise<CareerRole[]> => {
  const [{ data }, v2] = await Promise.all([getCareersRoles(), isCmsV2()]);
  const rows = data.length || v2 ? data : FALLBACK_ROLES;
  return rows.map((row) => toCareerRole(row as Partial<CareersRole> & Record<string, unknown>, v2));
});

export const getCareerRole = cache(async (slug: string): Promise<CareerRole | null> => {
  const roles = await getCareerRoles();
  return roles.find((role) => role.slug === slug) ?? null;
});

export const getHiringSteps = cache(async (): Promise<HiringStep[]> => {
  const [{ data }, v2] = await Promise.all([getCareersProcess(), isCmsV2()]);
  return data.length || v2
    ? data.map((item) => ({ n: item.number, title: item.title, body: item.body }))
    : FALLBACK_HIRING_STEPS;
});
