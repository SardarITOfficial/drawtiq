import Link from "next/link";
import { responsiveImage } from "@/lib/content/responsive-image";

export type TeamPerson = {
  id: string;
  name: string;
  role: string;
  photo: string | null;
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * The people from the Team page (Admin → Team), shown on About as a compact
 * grid. Each card links to the full profile list on /team.
 */
export function TeamPeople({ people, href = "/team" }: { people: TeamPerson[]; href?: string }) {
  if (!people.length) return null;
  return (
    <ul className="team-people">
      {people.map((person) => (
        <li key={person.id}>
          <Link href={href} className="team-person">
            <span className="team-person-photo">
              {person.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img {...responsiveImage(person.photo, "(max-width: 700px) 50vw, 240px", 640)} alt={person.name} loading="lazy" decoding="async" />
              ) : (
                <span className="team-person-initials" aria-hidden="true">{initials(person.name)}</span>
              )}
            </span>
            <span className="team-person-name">{person.name}</span>
            <span className="team-person-role mono">{person.role}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
