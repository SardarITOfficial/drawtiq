/**
 * Starting text for the legal pages. Used until each page is set up in
 * Admin → Website pages → Legal pages, where every line can be edited.
 */
export type LegalContent = {
  eyebrow: string;
  heading: string;
  updated: string;
  intro: string;
  sections: Array<{ title: string; body: string }>;
};

export const TERMS_DEFAULTS: LegalContent = {
  eyebrow: "Legal",
  heading: "Terms of Service",
  updated: "Last updated: 18 November 2026",
  intro: "These terms apply when you use drawtiq.com, including the free website design review and the chat assistant. By using the site, you agree to them.",
  sections: [
    { title: "About this website", body: "This website is run by Drawtiq, a design studio based in Bangladesh. You can reach us at contact@drawtiq.com." },
    { title: "Using the site", body: "Please use the site lawfully. Do not try to disrupt it, access areas that are not public, send harmful code, or collect its content in a way that overloads it." },
    { title: "Free website design review", body: "The review checks public web pages automatically. Only submit websites you own or have permission to review. Results are general guidance and may be incomplete, so they are not a guarantee of performance, accessibility, security or search ranking." },
    { title: "Chat assistant", body: "The assistant gives general information about Drawtiq. It can make mistakes, and nothing it says forms a contract or a binding quote. Please confirm important details with our team." },
    { title: "Prices and project work", body: "Prices on this site are starting points and are not a formal quote. Any project is governed by the written proposal or agreement made between you and Drawtiq, which takes priority over these terms." },
    { title: "Intellectual property", body: "The site's design, text, graphics, logos and portfolio work belong to Drawtiq or its clients and partners. You may view and share links to the site, but you may not copy or reuse its content without written permission." },
    { title: "Links to other websites", body: "The site may link to other services, such as Behance or Dribbble. We do not control those websites and are not responsible for their content or practices." },
    { title: "Limitation of liability", body: "The site is provided as it is. To the extent the law allows, Drawtiq is not liable for indirect or consequential loss arising from your use of the site or its free tools." },
    { title: "Changes to these terms", body: "We may update these terms from time to time. The date at the top of this page shows the latest version." },
    { title: "Governing law", body: "These terms are governed by the laws of Bangladesh, unless the law of your country requires otherwise." },
    { title: "Contact", body: "Questions about these terms can be sent to contact@drawtiq.com." },
  ],
};

export const PRIVACY_DEFAULTS: LegalContent = {
  eyebrow: "Legal",
  heading: "Privacy Policy",
  updated: "Last updated: 18 November 2026",
  intro: "This policy explains what information Drawtiq collects through drawtiq.com, why we collect it, and the choices you have.",
  sections: [
    { title: "Information you give us", body: "When you send an inquiry, we receive the details you enter in the contact form. When you apply for a role, we receive your application details and portfolio links. When you use the chat assistant, we keep the conversation so our team can reply and improve the service." },
    { title: "Website analytics", body: "If you allow analytics, we use anonymous first-party analytics to understand which pages are useful. We do not use it for advertising or cross-site tracking. You can choose essential-only when the notice appears." },
    { title: "Free website design review", body: "When you submit a website address, that public address is sent to a third-party testing service so the page can be checked. Please do not submit private links or addresses containing personal information." },
    { title: "How we use information", body: "We use information to reply to you, prepare proposals, deliver projects, review job applications, keep the site secure, and improve our services. We do not sell your personal information." },
    { title: "Service providers", body: "We use trusted providers for website hosting, data storage, email, website testing and automated assistance. They process information only as needed to provide those services." },
    { title: "How long we keep information", body: "We keep information only for as long as it is needed for the purposes above, or as long as the law requires." },
    { title: "Your choices", body: "You can ask to access, correct or delete your personal information by emailing contact@drawtiq.com. We will reply within a reasonable time." },
    { title: "Security", body: "We take reasonable steps to protect information, but no website or online service can be guaranteed completely secure." },
    { title: "Changes to this policy", body: "We may update this policy from time to time. The date at the top of this page shows the latest version." },
    { title: "Contact", body: "Privacy questions can be sent to contact@drawtiq.com." },
  ],
};
