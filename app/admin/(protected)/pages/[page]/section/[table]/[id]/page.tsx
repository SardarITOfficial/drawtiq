import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fieldsForSection, findSectionDef, type SectionTable } from "@/lib/admin/section-fields";
import { uuidSchema } from "@/lib/validation/content";
import { AdminBackLink, AdminPageHeader } from "../../../../../_components/admin-ui";
import { getWebsitePage } from "../../../../config";
import { SectionEditor } from "../../../../section-editor";

const TABLES: SectionTable[] = ["homepage_sections", "page_sections", "about_sections"];

type Props = { params: Promise<{ page: string; table: string; id: string }> };

export const metadata: Metadata = { title: "Edit section" };

/** One website section, edited with plain fields (pages/layout requires content:write). */
export default async function SectionEditorPage(props: Props) {
  const { page: pageKey, table, id } = await props.params;
  if (!TABLES.includes(table as SectionTable) || !uuidSchema.safeParse(id).success) notFound();

  const supabase = await createSupabaseServerClient();
  const { data: row } = await supabase.from(table).select("*").eq("id", id).maybeSingle();
  if (!row) notFound();

  const record = row as { page_key?: string; section_key: string; content?: Record<string, unknown>; seo_title?: string | null; seo_description?: string | null };
  const def = findSectionDef(table, record.page_key, record.section_key);
  if (!def) notFound();

  const [{ data: projects }, { data: posts }] = await Promise.all([
    supabase.from("projects").select("slug, title").eq("status", "published").order("sort_order", { ascending: true }),
    supabase.from("blog_posts").select("slug, title").eq("status", "published").order("sort_order", { ascending: true }),
  ]);

  const website = getWebsitePage(pageKey);
  const backHref = pageKey === "header-footer" ? "/admin/header-footer" : `/admin/pages/${pageKey}`;
  const content = record.content && typeof record.content === "object" ? record.content : {};

  return (
    <>
      <AdminBackLink href={backHref}>{pageKey === "header-footer" ? "Header & Footer" : website?.label ?? "Back"}</AdminBackLink>
      <AdminPageHeader
        kicker={pageKey === "header-footer" ? "Header & Footer" : website?.label ?? "Website pages"}
        title={def.title}
        description={def.description}
      />
      <SectionEditor
        table={table}
        id={id}
        title={def.title}
        backHref={backHref}
        viewHref={pageKey === "header-footer" ? "/" : website?.publicHref}
        fields={fieldsForSection(def, content)}
        initialContent={content}
        seo={def.seo ? { title: record.seo_title ?? "", description: record.seo_description ?? "" } : undefined}
        projectOptions={(projects ?? []).map((p: { slug: string; title: string }) => ({ value: p.slug, label: p.title }))}
        postOptions={(posts ?? []).map((p: { slug: string; title: string }) => ({ value: p.slug, label: p.title }))}
      />
    </>
  );
}
