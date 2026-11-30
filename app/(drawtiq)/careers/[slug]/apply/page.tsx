import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { APPLICATION_FORM_DEFAULTS, ApplicationForm } from "@/components/application-form";
import { getCmsVersion } from "@/lib/content/cms-version";
import { getCareerRole, getCareerRoles } from "@/lib/content/careers";
import { pageContent } from "@/lib/content/page-content";
import { pageSeo } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const roles = await getCareerRoles();
  return roles.filter((role) => role.isOpen).map((role) => ({ slug: role.slug }));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const role = await getCareerRole(params.slug);
  if (!role) return { title: "Role not found" };
  return {
    ...pageSeo({
      title: `Apply — ${role.title}`,
      description: `Apply for the ${role.title} role at Drawtiq.`,
      alternates: { canonical: `/careers/${role.slug}/apply` },
    }),
    // The job page is the one to index; the form adds nothing for search.
    robots: { index: false, follow: true },
  };
}

export default async function ApplyPage(props: Props) {
  const params = await props.params;
  const [role, copy, version] = await Promise.all([
    getCareerRole(params.slug),
    pageContent("careers-role", "apply", {
      eyebrow: "Apply",
      lead: "Tell us a little about you and share your work. It takes about five minutes.",
      stepsLabel: "What happens next",
      steps: [
        "We read your application properly.",
        "If it is a fit, we set up a relaxed call.",
        "A small, paid challenge, then a quick decision.",
      ],
      form: APPLICATION_FORM_DEFAULTS,
    }),
    getCmsVersion(),
  ]);
  // Level 2 stores the form text; before that the form keeps its built-in text.
  const formCopy = version === 1 ? APPLICATION_FORM_DEFAULTS : copy.form;

  if (!role) notFound();
  if (!role.isOpen) redirect(`/careers/${role.slug}`);

  return (
    <main id="main">
      <section className="page-hero section-wrap">
        <p className="eyebrow">
          <span className="status-dot"></span>
          {copy.eyebrow} / {role.title}
        </p>
        <h1>
          Apply for <em>{role.title}.</em>
        </h1>
        <p className="lead">{copy.lead}</p>
      </section>

      <section className="section-wrap contact-page-grid">
        <div className="contact-page-copy">
          <p className="eyebrow">The role</p>
          <h2>{role.title}</h2>
          {role.summary ? <p>{role.summary}</p> : null}
          {role.meta ? (
            <div className="contact-detail">
              <span className="mono">Details</span>
              <span>{role.meta}</span>
            </div>
          ) : null}
          <div className="contact-detail">
            <span className="mono">{copy.stepsLabel}</span>
            <ol className="contact-steps">
              {(copy.steps as string[]).map((step) => (
                <li key={step}><span>{step}</span></li>
              ))}
            </ol>
          </div>
          <div className="contact-detail">
            <Link href={`/careers/${role.slug}`} className="text-link">
              ← Back to the role
            </Link>
          </div>
        </div>

        <ApplicationForm roleSlug={role.slug} roleTitle={role.title} copy={formCopy} />
      </section>
    </main>
  );
}
