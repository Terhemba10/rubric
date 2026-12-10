"use client";

import { DrawnBanner } from "./drawn-banner";
import Link from "next/link";
import { getBadgeView, getDomainSettings } from "@/lib/chain/reads";
import { loadOpenCases, isUpcoming } from "@/lib/cases";
import { getHeight } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { useAreas } from "@/lib/client/areas";
import { domainLabel, domainOf } from "@/lib/domains";
import { DRAW_NOTE, HOURLY_NOTE, hourlyText, jobHourly } from "@/lib/front-door";
import { caseLabel, gnot, PHASE_LABEL } from "@/lib/format";
import { PHASE_TONE, timeLeft } from "./cases";
import { Footer, Loadable, PageHeader, Pill } from "./ui";
import { useWallet } from "./wallet";

export function JobsBoard() {
  const { address, version } = useWallet();
  const jobs = useQuery("jobs", async () => ({ list: await loadOpenCases(), height: await getHeight() }), 12_000, version);
  const view = useQuery(`jobs-badges:${address}`, async () => {
    const settings = await getDomainSettings().catch(() => undefined);
    return { settings, held: address ? new Set((await getBadgeView(address)).badges.map((b) => b.domain)) : new Set<string>() };
  }, 12_000, version);
  const [areas] = useAreas(address);

  return (
    <>
      <PageHeader title="Jobs board" intro="Every open and upcoming job, with what it pays and whether a badge is needed." />
      <DrawnBanner />
      <p className="note" style={{ maxWidth: "none" }}>{DRAW_NOTE}</p>
      <section aria-label="Jobs" className="section">
        <Loadable query={jobs} isEmpty={(d) => d.list.length === 0} empty={<span className="muted">No open jobs right now. <Link href="/post">Post one</Link>.</span>}>
          {(data) => (
            <div className="card table-card" tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens">
              <table style={{ minWidth: 820 }}>
                <thead>
                  <tr>
                    <th>JOB</th>
                    <th>DOMAIN</th>
                    <th>≈ PAY</th>
                    <th>MINUTES EACH</th>
                    <th>WHO CAN JUDGE</th>
                    <th>STATUS</th>
                    <th aria-label="Open" />
                  </tr>
                </thead>
                <tbody>
                  {data.list.map((v) => {
                    const t = v.task;
                    const rate = jobHourly(t);
                    const domain = domainOf(t.category);
                    const mine = !!address && areas.includes(domain);
                    const badgeNeeded = t.expertsOnly;
                    return (
                      <tr key={t.id}>
                        <td>
                          <span className="mono small muted">{caseLabel(t.id)}</span>
                          <div>{t.question}</div>
                        </td>
                        <td>
                          {domainLabel(domain)}
                          {mine && <div className="small accent-text">in your areas</div>}
                        </td>
                        <td>
                          <span className="mono">{rate === null ? "—" : hourlyText(rate)}</span>
                          <div className="small muted">{gnot(t.case.reward)} shared by {t.panel > 0 ? `${t.panel} jurors` : "the jury"}</div>
                        </td>
                        <td className="mono">{t.minutes > 0 ? t.minutes : "—"}</td>
                        <td>
                          {badgeNeeded ? (
                            <Pill tone={view.data?.held.has(domain) ? "success" : "warning"}>
                              {view.data?.held.has(domain) ? "Badge needed: you have it" : "Badge needed"}
                            </Pill>
                          ) : (
                            <Pill tone="neutral">Open to all</Pill>
                          )}
                        </td>
                        <td>
                          <Pill tone={PHASE_TONE[t.case.phase]}>{isUpcoming(v) ? "Upcoming" : PHASE_LABEL[t.case.phase]}</Pill>
                          <div className="small muted mono">{timeLeft(v, data.height)}</div>
                        </td>
                        <td className="right">
                          <Link className="button small-button" href={`/cases/${t.id}`}>View</Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Loadable>
        <p className="small muted">{HOURLY_NOTE}</p>
      </section>
      <Footer />
    </>
  );
}
