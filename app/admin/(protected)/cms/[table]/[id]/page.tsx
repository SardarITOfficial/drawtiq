import { notFound } from "next/navigation";
import { requirePagePermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminRecordForm } from "../../../_components/admin-record-form";
import { AdminBackLink } from "../../../_components/admin-ui";
import { getWebsitePage } from "../../../pages/config";
import { deleteCmsRecord, saveCmsRecord } from "../../actions";
import { cmsHref, safeAdminReturn } from "../../collection-table";
import { HOMEPAGE_SECTION_DEFAULTS } from "@/components/homepage-sections";
import { cmsTablePermission, isCmsTable } from "../../config";
import { CMS_TABLE_LABELS, SINGLETON_TABLES, cmsItemLabel, fieldsFor } from "../../schema";

export default async function CmsRecordPage(
  props: {
    params: Promise<{ table: string; id: string }>;
    searchParams?: Promise<{ saved?: string; return?: string; page_key?: string; section_key?: string; service_id?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  if (!isCmsTable(params.table)) notFound();
  const isNew = params.id === "new";
  const isSingleton = (SINGLETON_TABLES as readonly string[]).includes(params.table);
  await requirePagePermission(cmsTablePermission(params.table));
  const supabase = await createSupabaseServerClient();
  const { data } = isNew
    ? { data: null }
    : await supabase.from(params.table).select("*").eq("id", params.id).maybeSingle();
  if (!isNew && !data) notFound();

  const returnTo = safeAdminReturn(searchParams?.return);
  const pageKey =
    isNew && searchParams?.page_key && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(searchParams.page_key)
      ? searchParams.page_key
      : undefined;
  // A homepage section that only exists as built-in content starts from that
  // content, so the editor changes what visitors already see.
  const sectionKey = isNew ? searchParams?.section_key : undefined;
  const homepageDefaults =
    params.table === "homepage_sections" && sectionKey && HOMEPAGE_SECTION_DEFAULTS[sectionKey]
      ? { section_key: sectionKey, content: HOMEPAGE_SECTION_DEFAULTS[sectionKey], order_index: 0, is_visible: true }
      : undefined;
  const serviceId =
    isNew && searchParams?.service_id && /^[0-9a-f-]{36}$/i.test(searchParams.service_id) ? searchParams.service_id : undefined;
  let fields = fieldsFor(
    params.table,
    data ??
      homepageDefaults ??
      (params.table === "faqs" && (pageKey || serviceId)
        ? { page_key: serviceId ? "service" : pageKey, service_id: serviceId, is_visible: true }
        : pageKey
          ? { page_key: pageKey }
          : undefined)
  );
  if (params.table === "faqs") {
    const { data: services } = await supabase.from("services").select("id, title").order("sort_order", { ascending: true });
    fields = fields.map((field) =>
      field.name === "service_id"
        ? { ...field, type: "select" as const, options: [{ value: "", label: "— Not a service FAQ —" }, ...(services ?? []).map((s: { id: string; title: string }) => ({ value: s.id, label: s.title }))] }
        : field.name === "page_key"
          ? { ...field, options: [{ value: "pricing", label: "Pricing page" }, { value: "careers", label: "Careers page" }, { value: "service", label: "A service page" }] }
          : field
    );
  }

  if (params.table === "team_members") {
    // The team (category) is one of the teams listed on the Team page, so its
    // per-team counts add up. Any number of people may share a team or a role.
    const { data: teamsRow } = await supabase
      .from("page_sections")
      .select("content")
      .eq("page_key", "team")
      .eq("section_key", "teams")
      .maybeSingle();
    const items = (teamsRow?.content as { items?: Array<{ name?: string }> } | null)?.items ?? [];
    const names = items.map((item) => String(item?.name ?? "").trim()).filter(Boolean);
    const current = String((data as { discipline?: string | null } | null)?.discipline ?? "").trim();
    if (names.length) {
      fields = fields.map((field) =>
        field.name === "discipline"
          ? {
              ...field,
              label: "Team",
              type: "select" as const,
              options: [
                { value: "", label: "— No team —" },
                ...names.map((name) => ({ value: name, label: name })),
                // Keep a value that is not (or no longer) in the list.
                ...(current && !names.includes(current) ? [{ value: current, label: `${current} (not in the Teams row)` }] : []),
              ],
              hint: "Teams come from Website pages → Team → Teams row. Several people can share a team and a role.",
            }
          : field
      );
    }
  }

  if (params.table === "pricing_plan_features") {
    const { data: plans } = await supabase
      .from("pricing_plans")
      .select("id, name")
      .order("order_index", { ascending: true });

    const options = (plans ?? []).map((plan: any) => ({
      value: plan.id as string,
      label: plan.name as string,
    }));

    fields = fields.map((field) =>
      field.name === "plan_id"
        ? {
            ...field,
            type: "select" as const,
            options,
            hint: "Choose the pricing plan this feature belongs to.",
          }
        : field
    );
  }

  const backHref = returnTo ?? `/admin/cms/${params.table}`;

  return (
    <>
      <AdminBackLink href={backHref}>{backLabel(backHref, params.table)}</AdminBackLink>
      <AdminRecordForm
        action={saveCmsRecord}
        deleteAction={
          // A bound server action, since a plain closure can't reach a client component.
          isNew || isSingleton ? undefined : deleteCmsRecord.bind(null, params.table)
        }
        fields={fields}
        hiddenFields={{ table: params.table }}
        mode={isNew ? "create" : "edit"}
        recordId={isNew ? undefined : params.id}
        itemLabel={isSingleton ? "settings" : cmsItemLabel(params.table)}
        listHref={returnTo ?? `/admin/cms/${params.table}`}
        editHrefTemplate={cmsHref(`/admin/cms/${params.table}/[id]`, { return: returnTo })}
        saved={searchParams?.saved === "1"}
      />
    </>
  );
}

/** Names the screen the back arrow returns to. */
function backLabel(href: string, table: string) {
  const page = href.match(/^\/admin\/pages\/([a-z0-9-]+)/)?.[1];
  if (page) return getWebsitePage(page)?.label ?? "Back";
  if (href.startsWith("/admin/header-footer")) return "Header & Footer";
  if (href.startsWith("/admin/settings")) return "General";
  return CMS_TABLE_LABELS[table] ?? "Back";
}
