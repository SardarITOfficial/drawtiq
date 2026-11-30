"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSectionAction } from "./section-actions";

/** Creates a missing section record (e.g. a page's SEO record), then opens it. */
export function SetUpSectionButton({ page, pageKey, sectionKey }: { page: string; pageKey: string; sectionKey: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <button
        type="button"
        className="admin-button admin-button-secondary"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          const result = await createSectionAction(pageKey, sectionKey);
          setPending(false);
          if (result.ok) router.push(`/admin/pages/${page}/section/page_sections/${result.id}`);
          else setError(result.error);
        }}
      >
        {pending ? "Setting up…" : "Set up"}
      </button>
      {error ? <p className="admin-field-error">{error}</p> : null}
    </div>
  );
}
