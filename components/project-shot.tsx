import type { CSSProperties } from "react";
import type { PublicProject } from "@/lib/content/types";
import { projectVisualKind } from "@/lib/content/presentation";
import { responsiveImage } from "@/lib/content/responsive-image";

/** The coloured backgrounds the project illustrations always used. */
function backdrop(project: PublicProject, detail: boolean): { className: string; style?: CSSProperties } {
  const kind = projectVisualKind(project);
  if (kind === "fintech") return { className: "visual-fintech" };
  if (kind === "bloom") return { className: "visual-bloom" };
  if (kind === "goodkind") return { className: "visual-bloom", style: { background: "#e8d7c6" } };
  if (kind === "orbit") return { className: "visual-orbit", style: detail ? { background: "#1c201a" } : undefined };
  return {
    className: "visual-form",
    style: project.visualKey.toLowerCase().includes("field") ? { background: "#d6dfd2" } : undefined,
  };
}

/**
 * A project's image (the admin's cover image, or the built-in one) framed on
 * the project's coloured background. Used by the work cards and the case
 * study hero.
 */
export function ProjectShot({
  project,
  image,
  label,
  detail = false,
}: {
  project: PublicProject;
  image: string;
  label: string;
  detail?: boolean;
}) {
  const { className, style: builtIn } = backdrop(project, detail);
  const style = project.backgroundColor ? { ...builtIn, background: project.backgroundColor } : builtIn;
  return (
    <div className={`${detail ? "case-visual" : "project-visual"} ${className} has-shot`} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="project-shot" {...responsiveImage(image, detail ? "(max-width: 900px) 100vw, 1240px" : "(max-width: 900px) 100vw, 50vw")} alt={`${project.title} preview`} loading="lazy" decoding="async" />
      <span className="visual-label mono">{label}</span>
    </div>
  );
}
