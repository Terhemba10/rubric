"use client";

import { REALM_URL } from "@/lib/config";
import type { RaterInfo } from "@/lib/chain/types";
import { settledSeats, signedGnot } from "@/lib/format";
import { AgreementBar } from "./leaderboard";

function share(c: { coherent: number; incoherent: number; missed: number }): number {
  const n = c.coherent + c.incoherent + c.missed;
  return n === 0 ? -1 : Math.floor((c.coherent * 100) / n);
}

export function Record({ rater }: { rater: RaterInfo }) {
  const s = rater.juror.stats;
  const net = s.won - s.lost;
  return (
    <>
      <section aria-label="Record summary" className="grid three">
        <div className="card stat">
          <span className="label">Agreement rate</span>
          <span className="mono big">{rater.agreement < 0 ? "—" : `${rater.agreement}%`}</span>
          <span className="small muted">
            {s.coherent} matched, {s.incoherent} differed, {s.missed} missed.
          </span>
        </div>
        <div className="card stat">
          <span className="label">Cases settled</span>
          <span className="mono big">{settledSeats(s)}</span>
          <span className="small muted">
            {s.neutral} with no majority, {s.abstained} abstained.
          </span>
        </div>
        <div className="card stat">
          <span className="label">Stake +/−</span>
          <span className={`mono big ${net > 0 ? "success-text" : net < 0 ? "loss-text" : ""}`}>{signedGnot(net)}</span>
          <span className="small muted">Rewards minus penalties.</span>
        </div>
      </section>
      <section aria-label="Record by category" className="section">
        <h2>By category</h2>
        {rater.categories.length === 0 ? (
          <div className="card blank muted">No settled cases yet.</div>
        ) : (
          <div className="card table-card" tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens">
            <table style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  <th>CATEGORY</th>
                  <th>CASES</th>
                  <th>AGREEMENT</th>
                  <th>ABSTAINED</th>
                  <th>STAKE +/−</th>
                </tr>
              </thead>
              <tbody>
                {rater.categories.map((c) => (
                  <tr key={c.category}>
                    <td>{c.category}</td>
                    <td className="mono">{settledSeats(c)}</td>
                    <td>
                      <AgreementBar percent={share(c)} />
                    </td>
                    <td className="mono">{c.abstained}</td>
                    <td className="mono">{signedGnot(c.won - c.lost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="small muted">
          Every number is read from the chain.{" "}
          <a href={`${REALM_URL}:evaluator/${rater.address}`} target="_blank" rel="noreferrer">
            Check it on Gno.land ↗
          </a>
        </p>
      </section>
    </>
  );
}
