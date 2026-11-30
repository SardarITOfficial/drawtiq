import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/theme-provider";
import { SkipLink } from "@/components/skip-link";
import { CursorLabel } from "@/components/cursor-label";
import { BackToTop } from "@/components/back-to-top";
import { FOOTER_MODERN_DEFAULTS, FooterModern } from "@/components/footer-modern";
import { Nav } from "@/components/nav";
import { ServicePreview } from "@/components/service-preview";
import SmoothScroll from "@/components/smooth-scroll";
import GsapBootstrap from "@/components/gsap-init";
import AnimationsProvider from "@/components/animations-provider";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { ChatWidget } from "@/components/chat-widget";
import { aiConfigured } from "@/lib/ai/claude";
import { CHATBOT_DEFAULTS } from "@/lib/ai/chatbot-copy";
import { getFooterLinks, getFooterSocial, getGlobalSettings, getNavItems } from "@/lib/content/cms";
import { pageContent } from "@/lib/content/page-content";
import { getCmsVersion, isCmsV2 } from "@/lib/content/cms-version";
import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/components/json-ld";
import { WebMcpTools } from "@/components/webmcp-tools";
import { getTeamMembers } from "@/lib/content/cms";
import { getPublishedServices } from "@/lib/content/data";

// Every public page renders per request with live CMS content. Next's
// background cache refresh never completes on Hostinger, which froze pages
// at their build-time content and hid admin edits.
export const dynamic = "force-dynamic";

export default async function DrawtiqLayout({ children }: { children: ReactNode }) {
  const [{ data: navItems }, { data: footerLinks }, { data: footerSocial }, { data: settings }, site] = await Promise.all([
    getNavItems(), getFooterLinks(), getFooterSocial(), getGlobalSettings(),
    pageContent("global", "site", {
      telephone: "",
      logoPath: "",
      logoAlt: "Drawtiq",
      logoAriaLabel: "Drawtiq home",
      navCtaLabel: "Start a project",
      navCtaHref: "/contact",
      mobileCtaEyebrow: "Have a project in mind?",
      mobileCtaLabel: "Start a project",
      footerLogoPath: "",
      footerLogoAlt: "Drawtiq",
      footerCtaLabel: "Start a project",
      copyrightSuffix: "Made with care.",
    }),
  ]);
  const [{ data: team }, { data: services }] = await Promise.all([getTeamMembers(), getPublishedServices()]);
  const [footerCopy, chatbotCopy, v2, cmsVersion] = await Promise.all([
    pageContent("global", "footer-modern", FOOTER_MODERN_DEFAULTS),
    pageContent("global", "chatbot", CHATBOT_DEFAULTS),
    isCmsV2(),
    getCmsVersion(),
  ]);
  // The white logo is used wherever the background is dark: the footer, and
  // the header in dark mode.
  // In v2 the logos live only in the global/site record (editable by
  // Editors and Admins, as before); the migration copied them there.
  const whiteLogoPath = v2
    ? site.footerLogoPath
    : site.footerLogoPath || settings?.footer_logo_path || "/assets/Drawtiq-logo-white.png";
  const navSite = {
    ...site,
    logoPath: v2 ? site.logoPath : site.logoPath || settings?.logo_path || "/assets/Drawtiq-logo.png",
    darkLogoPath: whiteLogoPath,
  };
  const footerSite = {
    ...site,
    logoPath: whiteLogoPath,
  };
  return (
    <ThemeProvider>
      <>
        <JsonLd
          data={[
            organizationJsonLd(settings, footerSocial, navSite.logoPath, {
              telephone: site.telephone.trim() || null,
              founder: team.find((member) => /founder/i.test(member.role) && member.name?.trim())?.name,
              services: services.map((service) => ({ name: service.title, path: service.detailPath, description: service.intro || service.blurb })),
            }),
            websiteJsonLd(settings),
          ]}
        />
        <SkipLink />
         <Nav items={navItems} site={navSite} addReviewLink={cmsVersion < 3} />

        <div id="smooth-wrapper">
          <div id="smooth-content">
            {children}
            <FooterModern links={footerLinks} social={footerSocial} settings={settings} site={footerSite} copy={footerCopy} v2={v2} />
          </div>
        </div>

        <BackToTop />
        <ChatWidget copy={chatbotCopy} ai={aiConfigured()} />
        <CursorLabel />
        <ServicePreview />
        <div className="paper-grain" aria-hidden="true" />
        <SmoothScroll />
        <GsapBootstrap />
        <AnimationsProvider />
        <AnalyticsTracker />
        <WebMcpTools />
      </>
    </ThemeProvider>
  );
}
