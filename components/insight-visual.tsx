import type { PublicPost } from "@/lib/content/types";
import { responsiveImage } from "@/lib/content/responsive-image";

/**
 * A blog card's picture: the uploaded thumbnail when there is one, otherwise
 * the post's built-in colour artwork (unchanged).
 */
export function InsightVisual({ post, children }: { post: PublicPost; children: React.ReactNode }) {
  if (post.coverImage) {
    return (
      <div className="insight-visual has-image">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...responsiveImage(post.coverImage, "(max-width: 700px) 100vw, 420px", 828)} alt="" loading="lazy" decoding="async" />
      </div>
    );
  }
  return <div className={`insight-visual insight-${post.visual}`}>{children}</div>;
}
