"use client";

import { ErrorAlert } from "./ui";
import { useState } from "react";
import { REALM_URL } from "@/lib/config";
import type { RaterInfo } from "@/lib/chain/types";
import { settledSeats, signedGnot } from "@/lib/format";
import Link from "next/link";
import { getBadgeView, getSuspension } from "@/lib/chain/reads";
import { APPEAL_REVIEW_UGNOT } from "@/lib/config";
import { gnot } from "@/lib/format";
import { useQuery } from "@/lib/client/useQuery";
import { accuracy, badgeHint, domainLabel, domainStats, DOMAINS, LEVEL_HELP, LEVEL_LABEL, provisionalHint, settledIn, sortBadges, type DomainFilter, type DomainId } from "@/lib/domains";
import { Badges } from "./badges";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";
import { DomainTabs } from "./domain-tabs";
import { AgreementBar } from "./leaderboard";

function share(c: { coherent: number; incoherent: number; missed: number }): number {
  const n = c.coherent + c.incoherent + c.missed;
  return n === 0 ? -1 : Math.floor((c.coherent * 100) / n);
}

/** Why a rater was suspended, and the one appeal they have: it sends exactly the review jury's reward. */
function SuspensionNotice({ address }: { address: string }) {
  const { address: me, call } = useWallet();
  const { busy, error, run } = useAction();
  const info = useQuery(`suspension:${address}`, () => getSuspension(address)).data;
  if (!info) return null;
  const mine = me === address;
  return (
    <section aria-label="Suspension" className="card panel">
      <span className="strong">This rater is suspended</span>
      <span className="small">{info.reason}</span>
      {info.cases && <span className="small muted">Cases: {info.cases}</span>}
      {info.appealed ? (
        <span className="small">
          The appeal is a case of its own: <Link href={`/cases/${info.reviewCase}`}>{info.status === "suspended" ? "see the review" : `see the review (${info.status})`}</Link>.
        </span>
      ) : mine && info.status === "suspended" ? (
        <>
          <span className="small muted">You can appeal once. It sends exactly {gnot(APPEAL_REVIEW_UGNOT)}, the reward of the review jury, and opens a case, drawn like any other.</span>
          <div className="actions">
            <button type="button" className="button" disabled={busy} onClick={() => run(() => call("AppealSuspension", [], APPEAL_REVIEW_UGNOT))}>
              Appeal for {gnot(APPEAL_REVIEW_UGNOT)}
            </button>
          </div>
        </>
      ) : null}
      <ErrorAlert error={error} />
    </section>
  );
}

export function Record({ rater }: { rater: RaterInfo }) {
  const [domain, setDomain] = useState<DomainFilter>("all");
  const badgeView = useQuery(`badges:${rater.address}`, () => getBadgeView(rater.address)).data;
  const held = new Set((badgeView?.badges ?? []).map((b) => b.domain));
  const s = domainStats(rater, domain);
  const net = s.won - s.lost;
  return (
    <>
      {rater.level === "suspended" && <SuspensionNotice address={rater.address} />}
      {badgeView?.supported && (
        <section aria-label="Expert badges" className="stack tight">
          <h2>Expert badges</h2>
          {rater.level && (
            <span className="small">
              Level: <strong>{LEVEL_LABEL[rater.level] ?? rater.level}</strong> <span className="muted">{LEVEL_HELP[rater.level] ?? ""}</span>
            </span>
          )}
          {badgeView.badges.length > 0 ? <Badges badges={sortBadges(badgeView.badges)} /> : <span className="small muted">No expert badges yet.</span>}
          <ul className="small muted">
            {sortBadges(badgeView.badges).map((b) => {
              const w = badgeView.windows[b.domain];
              return (
                <li key={`held-${b.domain}`}>
                  {domainLabel(b.domain as DomainId)}: {b.level === "provisional" ? provisionalHint() : "Confirmed."}
                  {w && w.of > 0 ? ` Last ${w.of} counted votes: ${w.agreed} agreed (${Math.floor((w.agreed * 100) / w.of)}%).` : ""}
                </li>
              );
            })}
            {DOMAINS.filter((d) => !held.has(d.id) && settledIn(domainStats(rater, d.id)) > 0).map((d) => (
              <li key={d.id}>{badgeHint(rater, d.id)}</li>
            ))}
          </ul>
        </section>
      )}
      <DomainTabs value={domain} onChange={setDomain} />
      <section aria-label="Record summary" className="grid three">
        <div className="card stat">
          <span className="label">Agreement rate</span>
          <span className="mono big">{accuracy(s) < 0 ? "—" : `${accuracy(s)}%`}</span>
          <span className="small muted">
            {s.coherent} matched, {s.incoherent} differed, {s.missed} missed{s.near > 0 ? `, ${s.near} within 1 point` : ""}.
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
        <h2>By domain</h2>
        <div className="card table-card" tabIndex={0} role="region" aria-label="Accuracy by domain">
          <table style={{ minWidth: 480 }}>
            <thead>
              <tr><th>DOMAIN</th><th>CASES</th><th>AGREEMENT</th></tr>
            </thead>
            <tbody>
              {DOMAINS.map((d) => {
                const ds = domainStats(rater, d.id);
                return (
                  <tr key={d.id}>
                    <td>{d.label}</td>
                    <td className="mono">{settledIn(ds)}</td>
                    <td><AgreementBar percent={accuracy(ds)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
