"use client";

import { useState } from "react";
import Link from "next/link";
import type { PricingPlan, PricingPlanFeature } from "@/lib/content/cms";
import { showLink } from "@/lib/content/show";

type Plan = {
  name: string;
  tagline: string;
  monthly: number;
  quarterly: number;
  features: string[];
  featured?: boolean;
  cta: string;
};

const plans: Plan[] = [
  {
    name: "Essential",
    tagline: "For focused, one-at-a-time design needs.",
    monthly: 2400,
    quarterly: 2000,
    cta: "Start with Essential",
    features: [
      "One active request at a time",
      "UI/UX or graphic design",
      "Two revision rounds per request",
      "Weekly progress updates",
      "Async collaboration in your tools",
      "Pause or cancel anytime",
    ],
  },
  {
    name: "Growth",
    tagline: "For teams shipping continuously.",
    monthly: 4800,
    quarterly: 4100,
    featured: true,
    cta: "Start with Growth",
    features: [
      "Two active requests in parallel",
      "All design services, including motion",
      "A dedicated design lead",
      "48-hour first response",
      "Weekly working session",
      "Design system upkeep",
      "Priority support",
    ],
  },
  {
    name: "Studio",
    tagline: "A full creative team, embedded.",
    monthly: 9600,
    quarterly: 8400,
    cta: "Talk about Studio",
    features: [
      "Unlimited request queue",
      "All services, including video editing",
      "Senior multi-disciplinary team",
      "Same-day response",
      "Strategy workshops",
      "Motion & video production",
      "Roadmap and delivery SLA",
    ],
  },
];

const money = (value: number) =>
  "$" + value.toLocaleString("en-US", { maximumFractionDigits: 0 });

export function PricingPlans({
  cmsPlans = [],
  cmsFeatures = [],
  labels,
  v2 = false,
}: {
  cmsPlans?: PricingPlan[];
  cmsFeatures?: PricingPlanFeature[];
  /** CMS v2: stored labels and plans only, nothing invented. */
  v2?: boolean;
  labels?: {
    monthly?: string;
    quarterly?: string;
    quarterlySave?: string;
    featured?: string;
    perMonth?: string;
    monthlyNote?: string;
    quarterlyNote?: string;
    ctaHref?: string;
  };
}) {
  const monthlyLabel = v2 ? labels?.monthly ?? "" : labels?.monthly || "Monthly";
  const quarterlyLabel = v2 ? labels?.quarterly ?? "" : labels?.quarterly || "Quarterly";
  const quarterlySave = v2 ? labels?.quarterlySave ?? "" : labels?.quarterlySave || "save 15%";
  const featuredLabel = v2 ? labels?.featured ?? "" : labels?.featured || "Most popular";
  const perMonthLabel = v2 ? labels?.perMonth ?? "" : labels?.perMonth || "/ month";
  const monthlyNote = v2 ? labels?.monthlyNote ?? "" : labels?.monthlyNote || "Rolling monthly · cancel anytime";
  const quarterlyNote = v2 ? labels?.quarterlyNote ?? "" : labels?.quarterlyNote || "Billed quarterly · pause anytime";
  const ctaHref = v2 ? labels?.ctaHref ?? "" : labels?.ctaHref || "/contact";
  const [quarterly, setQuarterly] = useState(false);
  const displayPlans: Plan[] = cmsPlans.length || v2
    ? cmsPlans.map((plan) => ({
        name: plan.name,
        tagline: plan.tagline || "",
        monthly: plan.monthly_price,
        quarterly: plan.quarterly_price,
        cta: v2 ? plan.cta_label || "" : plan.cta_label || `Start with ${plan.name}`,
        featured: plan.is_featured,
        features: cmsFeatures
          .filter((feature) => feature.plan_id === plan.id)
          .map((feature) => feature.feature_text),
      }))
    : plans;

  return (
    <div className="pricing">
      <div className="pricing-toggle" role="group" aria-label="Billing period">
        <button
          type="button"
          className={quarterly ? "" : "active"}
          aria-pressed={!quarterly}
          onClick={() => setQuarterly(false)}
        >
          {monthlyLabel}
        </button>
        <button
          type="button"
          className={quarterly ? "active" : ""}
          aria-pressed={quarterly}
          onClick={() => setQuarterly(true)}
        >
          {quarterlyLabel} <span>{quarterlySave}</span>
        </button>
      </div>

      <div className="pricing-grid">
        {displayPlans.map((plan) => (
          <article
            key={plan.name}
            className={`pricing-card reveal${plan.featured ? " featured" : ""}`}
          >
            {plan.featured && <span className="pricing-flag mono">{featuredLabel}</span>}
            <h2>{plan.name}</h2>
            <p className="pricing-tagline">{plan.tagline}</p>
            <p className="pricing-price">
              <strong>{money(quarterly ? plan.quarterly : plan.monthly)}</strong>
              <span>{perMonthLabel}</span>
            </p>
            <p className="pricing-note">
              {quarterly ? quarterlyNote : monthlyNote}
            </p>
            {showLink(plan.cta, ctaHref) ? (
              <Link href={ctaHref} className="button button-dark pricing-cta">
                {plan.cta} <span>{"\u2197\uFE0E"}</span>
              </Link>
            ) : null}
            <ul className="pricing-features">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}
