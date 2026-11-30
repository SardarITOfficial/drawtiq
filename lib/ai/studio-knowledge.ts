import "server-only";

import { cache } from "react";
import {
  getCareersFaqs,
  getContactSettings,
  getFaqs,
  getGlobalSettings,
  getHomepageSections,
  getPricingAddons,
  getPricingEngagementModels,
  getPricingFaqs,
  getPricingPlanFeatures,
  getPricingPlans,
  getTeamMembers,
} from "@/lib/content/cms";
import { getCareerRoles } from "@/lib/content/careers";
import { getPublishedPosts, getPublishedProjects, getPublishedServices } from "@/lib/content/data";
import { pageContent } from "@/lib/content/page-content";
import { CHATBOT_DEFAULTS } from "@/lib/ai/chatbot-copy";
import type { StudioKnowledge } from "@/lib/ai/knowledge-types";

const clean = (value: unknown) =>
  String(value ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Unfinished notes such as "[ADD: ...]" are never repeated to visitors. */
const finished = (text: string) =>
  text
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !/\[(add|todo)\b/i.test(sentence))
    .join(" ")
    .trim();

/**
 * Everything the assistant and llms.txt may state about the studio, read from
 * the published CMS content on each request, so edits in the admin are what
 * they say. Nothing here is written by hand.
 */
export const getStudioKnowledge = cache(async (): Promise<StudioKnowledge> => {
  const [
    { data: settings },
    { data: services },
    { data: plans },
    { data: features },
    { data: addons },
    { data: models },
    { data: pricingFaqs },
    { data: careersFaqs },
    { data: serviceFaqs },
    { data: team },
    { data: projects },
    { data: posts },
    { data: homepage },
    { data: contact },
    roles,
    pricingCopy,
    chatbot,
  ] = await Promise.all([
    getGlobalSettings(),
    getPublishedServices(),
    getPricingPlans(),
    getPricingPlanFeatures(),
    getPricingAddons(),
    getPricingEngagementModels(),
    getPricingFaqs(),
    getCareersFaqs(),
    getFaqs("service"),
    getTeamMembers(),
    getPublishedProjects(),
    getPublishedPosts(),
    getHomepageSections(),
    getContactSettings(),
    getCareerRoles(),
    pageContent("pricing", "copy", { lead: "" }),
    pageContent("global", "chatbot", CHATBOT_DEFAULTS),
  ]);

  const section = (key: string) =>
    (homepage.find((item) => item.section_key === key)?.content ?? {}) as Record<string, unknown>;
  const studio = section("studio-section");
  const process = Array.isArray(section("process-section").steps)
    ? (section("process-section").steps as Array<Record<string, unknown>>)
    : [];
  const paragraphs = Array.isArray(studio.paragraphs) ? (studio.paragraphs as unknown[]) : [];
  const values = Array.isArray(studio.values) ? (studio.values as Array<Record<string, unknown>>) : [];

  return {
    email: settings?.contact_email || "contact@drawtiq.com",
    tagline: clean(settings?.footer_tagline),
    about: [...paragraphs.map(clean), ...values.map((value) => `${clean(value.label)}: ${clean(value.text)}`)].filter(Boolean),
    replyTime: clean(contact?.hero_lead),
    pricingNote: clean(pricingCopy.lead),
    services: (services ?? []).map((service) => ({
      slug: service.slug,
      title: clean(service.title),
      blurb: clean(service.blurb),
      intro: clean(service.intro),
      tags: service.tags.map(clean),
      path: service.detailPath,
      deliverables: service.deliverables.map((item) => clean(item.title)).filter(Boolean),
      faqs: serviceFaqs
        .filter((faq) => faq.service_id && faq.service_id === service.id)
        .map((faq) => ({ q: clean(faq.question), a: clean(faq.answer) })),
    })),
    plans: plans
      .filter((plan) => plan.monthly_price > 0)
      .map((plan) => ({
        name: clean(plan.name),
        tagline: clean(plan.tagline),
        monthly: plan.monthly_price,
        quarterly: plan.quarterly_price,
        features: features.filter((feature) => feature.plan_id === plan.id).map((feature) => clean(feature.feature_text)),
      })),
    addons: addons.map((addon) => ({ title: clean(addon.title), price: clean(addon.price), note: clean(addon.note) })),
    models: models.map((model) => ({ title: clean(model.title), body: clean(model.body) })),
    faqs: [
      ...pricingFaqs.map((faq) => ({ q: clean(faq.question), a: clean(faq.answer), path: "/pricing" })),
      ...careersFaqs.map((faq) => ({ q: clean(faq.question), a: clean(faq.answer), path: "/careers" })),
    ],
    process: process
      .map((step) => ({ title: clean(step.title), body: finished(clean(step.body)) }))
      .filter((step) => step.title && step.body),
    team: team
      .filter((member) => member.name?.trim())
      .map((member) => ({ name: clean(member.name), role: clean(member.role) })),
    projects: (projects ?? []).map((project) => ({
      title: clean(project.title),
      category: clean(project.category),
      industry: clean(project.industry),
      summary: clean(project.lead || project.summary),
      path: `/case-study/${project.slug}`,
    })),
    posts: (posts ?? []).map((post) => ({ title: clean(post.title), excerpt: clean(post.excerpt), path: `/insights/${post.slug}` })),
    openRoles: roles.filter((role) => role.isOpen).map((role) => ({ title: clean(role.title), path: `/careers/${role.slug}` })),
    notes: String(chatbot.knowledge ?? "").trim(),
  };
});
