"use client";

import { getShadowStats } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { domainLabel, shadowRows } from "@/lib/domains";
import { AgreementBar } from "./leaderboard";

/** How often the AI judge's sealed shadow vote matched the experts' ruling, per domain. Hidden where the realm has none. */
export function AIvsExperts() {
  const stats = useQuery("shadow-stats", () => getShadowStats().catch(() => [])).data;
  const rows = shadowRows(stats ?? []);
  if (rows.length === 0) return null;
  return (
    <section aria-label="AI versus experts" className="section">
      <h2>AI vs experts</h2>
      <p className="small muted">
        On experts-only cases the AI judge seals a vote while the experts vote, and opens it after the case is settled. It never decides anything and is never paid for it.
      </p>
      <div className="card table-card" tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens">
        <table style={{ minWidth: 520 }}>
          <thead>
            <tr><th>DOMAIN</th><th>SHADOW VOTES</th><th>OPENED</th><th>MATCHED THE EXPERTS</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.domain}>
                <td>{domainLabel(r.domain)}</td>
                <td className="mono">{r.committed}</td>
                <td className="mono">{r.revealed}</td>
                <td><AgreementBar percent={r.percent} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
