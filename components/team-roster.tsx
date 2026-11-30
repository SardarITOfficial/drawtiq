"use client";

import { useState } from "react";
import { responsiveImage } from "@/lib/content/responsive-image";

export type RosterMember = {
  id: string;
  name: string;
  role: string;
  team: string;
  bio: string;
  photo: string;
  linkedin?: string | null;
  website?: string | null;
};

/**
 * Team roster: names as large rows; the active person's portrait, role and bio
 * show in a sticky frame beside the list. Hover or focus a row to switch.
 * On small screens every row shows its own portrait instead.
 */
export function TeamRoster({ members }: { members: RosterMember[] }) {
  const [active, setActive] = useState(0);
  const current = members[active] ?? members[0];
  if (!current) return null;

  return (
    <div className="roster">
      <ol className="roster-list">
        {members.map((member, index) => (
          <li key={member.id}>
            <button
              type="button"
              className="roster-row"
              aria-current={index === active ? "true" : undefined}
              onPointerEnter={() => setActive(index)}
              onFocus={() => setActive(index)}
              onClick={() => setActive(index)}
            >
              <span className="roster-index mono">{String(index + 1).padStart(2, "0")}</span>
              <span className="roster-name">{member.name}</span>
              <span className="roster-role">{member.role}</span>
              <span className="roster-team mono">{member.team}</span>
              <img className="roster-thumb" {...responsiveImage(member.photo, "(max-width: 900px) 100vw, 120px", 828)} alt="" loading="lazy" decoding="async" />
            </button>
          </li>
        ))}
      </ol>

      <aside className="roster-card" aria-live="polite">
        <div className="roster-photo" key={current.id}>
          <img {...responsiveImage(current.photo, "(max-width: 900px) 100vw, 420px", 828)} alt={current.name} loading="lazy" decoding="async" />
          <span className="roster-badge mono">{current.team}</span>
        </div>
        <div className="roster-meta">
          <h3>{current.name}</h3>
          <p className="roster-meta-role mono">{current.role}</p>
          {current.bio ? <p className="roster-bio">{current.bio}</p> : null}
          {current.linkedin || current.website ? (
            <div className="roster-links">
              {current.linkedin ? (
                <a href={current.linkedin} target="_blank" rel="noopener noreferrer" className="text-link">
                  LinkedIn <span>{"\u2197\uFE0E"}</span>
                </a>
              ) : null}
              {current.website ? (
                <a href={current.website} target="_blank" rel="noopener noreferrer" className="text-link">
                  Portfolio <span>{"\u2197\uFE0E"}</span>
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
