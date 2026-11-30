import { redirect } from "next/navigation";

export default async function CaseStudyRootPage(
  props: {
    searchParams?: Promise<{ project?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const project = searchParams?.project || "northstar";
  redirect(`/case-study/${project}`);
}
