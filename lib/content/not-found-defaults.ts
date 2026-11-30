/**
 * Built-in copy for the 404 page. Used until the "404 page" section is set up
 * in Admin → Website pages → 404 page; setting it up starts from this copy.
 */
export const NOT_FOUND_DEFAULTS = {
  eyebrow: "404 / Page not found",
  heading: "This page took<br /><em>a different path.</em>",
  lead: "The page you are looking for has moved, been renamed, or never existed. Let's get you somewhere useful.",
  primary: { label: "Back to home", href: "/" },
  secondary: { label: "View selected work", href: "/work" },
  linksTitle: "Or pick up from here",
  links: [
    { label: "Services", body: "What we design and how we work.", href: "/services" },
    { label: "Insights", body: "Notes and ideas from the studio.", href: "/insights" },
    { label: "Contact", body: "Tell us about your project.", href: "/contact" },
  ],
};

export type NotFoundContent = typeof NOT_FOUND_DEFAULTS;
