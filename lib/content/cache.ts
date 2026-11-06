/**
 * Cache tag for public content.
 *
 * Public pages now render per request with live Supabase reads, so nothing
 * is cached under this tag. Admin mutations still call revalidateTag with it,
 * which is harmless and keeps the door open if caching returns later.
 */
export const PUBLIC_CONTENT_TAG = "public-content";
