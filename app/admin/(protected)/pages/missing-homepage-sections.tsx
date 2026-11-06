import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { HOMEPAGE_SECTION_DEFAULTS } from "@/components/homepage-sections";

const LABELS: Record<string, string> = {
  "showcase-light": "Hero (Studio in motion)",
  hero: "Original hero (hidden on the homepage)",
  "trust-strip": "Principles strip (hidden on the homepage)",
  "work-section": "Selected work",
  "services-section": "Services",
  "process-section": "Process",
  "studio-section": "Studio",
  "insights-section": "Insights",
  "contact-section": "Contact",
};

/**
 * Homepage sections that still use their built-in copy because no CMS row
 * exists. "Add" opens the record form pre-filled with that copy.
 */
export async function MissingHomepageSections() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("homepage_sections").select("section_key");
  if (error) return null;

  const existing = new Set((data ?? []).map((row) => row.section_key as string));
  const missing = Object.keys(HOMEPAGE_SECTION_DEFAULTS).filter((key) => !existing.has(key));
  if (missing.length === 0) return null;

  return (
    <section className="admin-panel">
      <div className="admin-panel-header">
        <div>
          <p className="admin-kicker">Built-in sections</p>
          <h2>Not editable yet</h2>
          <p className="admin-field-hint">
            These sections show built-in text. Add one to edit it here; the form
            starts with exactly what the homepage shows now.
          </p>
        </div>
      </div>
      <ul className="admin-cms-list">
        {missing.map((key) => (
          <li key={key}>
            <Link
              className="admin-record-link"
              href={`/admin/cms/homepage_sections/new?section_key=${key}&return=/admin/pages/homepage`}
            >
              <strong>+ Add {LABELS[key] ?? key}</strong>
              <span>Section key: {key}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
