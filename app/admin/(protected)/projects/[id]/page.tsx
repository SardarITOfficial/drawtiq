import type { Metadata } from "next";
import { getProject } from "@/lib/admin/data";
import { AdminBackLink, AdminErrorState, AdminPageHeader } from "../../_components/admin-ui";
import { ProjectForm } from "../project-form";
import { getCmsVersion } from "@/lib/content/cms-version";

export const metadata: Metadata = {
  title: "Edit project",
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ saved?: string }>;
};

export default async function EditProjectPage(props: PageProps) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const result = await getProject(params.id);

  if (!result.ok) {
    return (
      <>
        <AdminBackLink href="/admin/projects">Projects</AdminBackLink>
        <AdminErrorState title="Project could not load" message={result.error} />
      </>
    );
  }

  return (
    <>
      <AdminBackLink href="/admin/projects">Projects</AdminBackLink>
      <AdminPageHeader
        kicker="Content / Projects"
        title={result.data.title}
        description={`Editing /${result.data.slug}`}
      />
      <div className="admin-form-card">
        <ProjectForm
          cmsVersion={await getCmsVersion()}
          initial={result.data}
          saved={searchParams?.saved === "1"}
        />
      </div>
    </>
  );
}
