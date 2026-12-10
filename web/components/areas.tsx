"use client";

import { useAreas } from "@/lib/client/areas";
import type { RaterInfo } from "@/lib/chain/types";
import { badgeHint, DOMAINS, type DomainId, type DomainSetting } from "@/lib/domains";
import { needsBadge } from "@/lib/front-door";

/**
 * The areas a rater wants to be drawn in. The choice is kept in this browser only; the realm draws by stake and,
 * for experts-only domains, by badge. General needs no badge.
 */
export function AreaPicker({
  address,
  settings,
  held,
  rater,
}: {
  address: string;
  settings: readonly DomainSetting[] | undefined;
  held: ReadonlySet<string>;
  rater: RaterInfo | null | undefined;
}) {
  const [areas, setAreas] = useAreas(address);

  const toggle = (id: DomainId) => setAreas(areas.includes(id) ? areas.filter((x) => x !== id) : [...areas, id]);

  return (
    <div className="stack tight">
      {DOMAINS.map((d) => {
        const badge = needsBadge(settings, d.id);
        const have = held.has(d.id);
        return (
          <label key={d.id} className="small" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <input type="checkbox" checked={areas.includes(d.id)} onChange={() => toggle(d.id)} style={{ marginTop: 3 }} />
            <span>
              <strong>{d.label}</strong>{" "}
              {!badge ? (
                <span className="muted">{d.id === "general" ? "No CV needed, start now." : "Open to all."}</span>
              ) : have ? (
                <span className="success-text">You hold the expert badge.</span>
              ) : (
                <span className="muted">
                  Badge needed: apply with a CV and a few questions (applications open soon), or earn it.{" "}
                  {rater ? badgeHint(rater, d.id) : "Earn it with 5 counted votes at 80% agreement."}
                </span>
              )}
            </span>
          </label>
        );
      })}
      <span className="small muted">Your choice is saved in this browser. Jurors are drawn at random, so choosing an area does not guarantee a job.</span>
    </div>
  );
}
