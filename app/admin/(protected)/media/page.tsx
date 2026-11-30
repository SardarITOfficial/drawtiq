import type { Metadata } from "next";
import { AdminPageHeader } from "../_components/admin-ui";
import { MediaLibrary } from "../_components/media-library";

export const metadata: Metadata = { title: "Media" };

/** Every image on the site: uploads (can be deleted) and built-in images. */
export default function MediaPage() {
  return (
    <>
      <AdminPageHeader
        kicker="Site-wide"
        title="Media"
        description="Every image the site uses. Upload new images here or from any image field, see where each one is used, and delete uploads you no longer need. Built-in images are part of the site code and cannot be deleted here."
      />
      <section className="admin-panel">
        <MediaLibrary mode="manage" folder="uploads" />
      </section>
    </>
  );
}
