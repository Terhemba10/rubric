"use client";

import Link from "next/link";
import type { RaterInfo } from "@/lib/chain/types";
import { displayName, settledSeats, shortAddress, signedGnot } from "@/lib/format";
import { Pill } from "./ui";

export function AgreementBar({ percent }: { percent: number }) {
  if (percent < 0) return <span className="muted">No counted votes yet</span>;
  return (
    <div className="agreement">
      <div className="track">
        <div className="fill" style={{ width: `${percent}%` }} />
      </div>
      <span className="mono">{percent}%</span>
    </div>
  );
}

export function LeaderboardTable({ raters, offset = 0 }: { raters: RaterInfo[]; offset?: number }) {
  return (
    <div className="card table-card" tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens">
      <table style={{ minWidth: 720 }}>
        <thead>
          <tr>
            <th>RANK</th>
            <th>EVALUATOR</th>
            <th>TYPE</th>
            <th>CASES</th>
            <th>AGREEMENT</th>
            <th>STAKE +/−</th>
          </tr>
        </thead>
        <tbody>
          {raters.map((r, i) => {
            const net = r.juror.stats.won - r.juror.stats.lost;
            return (
              <tr key={r.address} className={r.ai ? "ai" : undefined}>
                <td className="mono">{offset + i + 1}</td>
                <td>
                  <Link href={`/evaluator/${r.address}`} className="who">
                    <span className="who-name">{displayName(r)}</span>
                    {r.name && <span className="mono small muted">{shortAddress(r.address)}</span>}
                  </Link>
                </td>
                <td>
                  <Pill tone={r.ai ? "accent" : "neutral"}>{r.ai ? "AI" : "Human"}</Pill>
                  {r.model && <div className="small muted">{r.model}</div>}
                </td>
                <td className="mono">{settledSeats(r.juror.stats)}</td>
                <td>
                  <AgreementBar percent={r.agreement} />
                </td>
                <td className={`mono ${net > 0 ? "success-text" : net < 0 ? "loss-text" : ""}`}>{signedGnot(net)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
