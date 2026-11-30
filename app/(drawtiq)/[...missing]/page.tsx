import type { Metadata } from "next";
import { notFound } from "next/navigation";

// Same title as the 404 page itself, so the browser tab keeps it after load.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

/**
 * Any address no other route matches lands here and renders the site's own
 * 404 page (app/(drawtiq)/not-found.tsx) inside the normal layout, with a
 * real 404 status. Every existing route is more specific, so it wins.
 */
export default function MissingPage() {
  notFound();
}
