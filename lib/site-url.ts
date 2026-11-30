/** The live site. Auth emails always land here unless NEXT_PUBLIC_SITE_URL says otherwise. */
export const LIVE_SITE_URL = "https://drawtiq.com";

/**
 * Canonical public site URL used in auth email redirects (password reset,
 * invitations).
 *
 * Uses NEXT_PUBLIC_SITE_URL when set, otherwise the live site, so a reset
 * requested from a local build still sends the user to the production
 * password screen. The browser origin is no longer used as a fallback.
 */
export function getSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Ignore an invalid environment value and use the live site.
    }
  }

  return LIVE_SITE_URL;
}
