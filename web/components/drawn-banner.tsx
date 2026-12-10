"use client";

import Link from "next/link";
import { loadCase } from "@/lib/cases";
import { getHeight, getRater } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { drawnCases, drawnText } from "@/lib/drawn";
import { caseLabel } from "@/lib/format";
import { useWallet } from "./wallet";

/** Shown to a connected wallet that sits on a jury and owes a vote or a reveal. Works without Telegram. */
export function DrawnBanner() {
  const { address, version } = useWallet();
  const query = useQuery(`drawn:${address}:${version}`, async () => {
    if (!address) return [];
    const rater = await getRater(address);
    if (!rater) return [];
    const [views, height] = await Promise.all([Promise.all(rater.juror.activeCases.map(loadCase)), getHeight()]);
    const now = Date.now();
    return drawnCases(views.filter((v) => v !== null), address, height, now).map((n) => ({ ...n, text: drawnText(n, now) }));
  }, 10_000);
  const list = query.data ?? [];
  if (!address || list.length === 0) return null;
  return (
    <section className="section" aria-label="You have been drawn">
      {list.map((n) => (
        <div key={n.caseId} className="alert warning" role="status" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <span>
            <strong>You&apos;ve been drawn</strong> on case {caseLabel(n.caseId)}. {n.text}
          </span>
          <Link className="button primary" href={`/cases/${n.caseId}`}>Open case</Link>
        </div>
      ))}
    </section>
  );
}
