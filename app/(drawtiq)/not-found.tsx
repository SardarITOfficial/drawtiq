import type { Metadata } from "next";
import { NotFoundView } from "@/components/not-found-view";
import { getNotFoundContent } from "@/lib/content/not-found";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

/** Shown for any address the site does not have (with the normal header and footer). */
export default async function NotFound() {
  return <NotFoundView content={await getNotFoundContent()} />;
}
