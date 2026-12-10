"use client";

import { badgeLabel, sortBadges, type Badge } from "@/lib/domains";
import { Pill } from "./ui";

/** Expert badges, one pill per domain, with how it was gained. */
export function Badges({ badges }: { badges: Badge[] | undefined }) {
  if (!badges || badges.length === 0) return null;
  return (
    <span className="badges">
      {sortBadges(badges).map((b) => (
        <Pill key={b.domain} tone="accent">
          {badgeLabel(b)}
        </Pill>
      ))}
    </span>
  );
}
