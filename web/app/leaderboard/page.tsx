"use client";

import { useState } from "react";
import { LeaderboardTable } from "@/components/leaderboard";
import { Footer, Loadable, PageHeader } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { getAllRaters, getBadgesFor } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { splitTestAccounts } from "@/lib/test-accounts";
import { SealTimes } from "@/components/seal-times";
import { AIvsExperts } from "@/components/ai-vs-experts";
import { DomainTabs } from "@/components/domain-tabs";
import { domainCounts, domainLabel, rankInDomain, type DomainFilter } from "@/lib/domains";

const PAGE = 25;

export default function Leaderboard() {
  const { version } = useWallet();
  const [page, setPage] = useState(0);
  const [domain, setDomain] = useState<DomainFilter>("all");
  const board = useQuery(`board:all:${version}`, async () => {
    const split = splitTestAccounts(await getAllRaters());
    return { ...split, badges: await getBadgesFor([...split.ranked, ...split.test].map((r) => r.address)) };
  });
  return (
    <>
      <PageHeader
        title="Leaderboard"
        intro="Ranked on chain by agreement with the final jury, then number of counted votes, then stake won or lost. Pick a domain to see accuracy in that domain only, the AI judge included."
      />
      <p className="note" style={{ maxWidth: "none" }} role="note">
        Test rater N wallets are run by the builder from scripts; the two Terhemba wallets and the Gemini judge are real.
      </p>
      <section aria-label="Full ranking" className="section">
        <Loadable query={board}>
          {({ ranked: all, test, badges }) => {
            const ranked = rankInDomain(all, domain);
            return (
            <>
              <DomainTabs value={domain} counts={domainCounts(all)} onChange={(d) => { setDomain(d); setPage(0); }} />
              {ranked.length === 0 ? (
                <div className="card blank muted">{domain === "all" ? "No raters yet." : `No settled ${domainLabel(domain)} cases yet.`}</div>
              ) : (
                <LeaderboardTable raters={ranked.slice(page * PAGE, (page + 1) * PAGE)} offset={page * PAGE} domain={domain} badges={badges} />
              )}
              {ranked.length > PAGE && (
                <div className="pager">
                  <button type="button" className="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
                    Previous
                  </button>
                  <span className="small muted">
                    {page * PAGE + 1}–{Math.min(ranked.length, (page + 1) * PAGE)} of {ranked.length}
                  </span>
                  <button type="button" className="button" disabled={(page + 1) * PAGE >= ranked.length} onClick={() => setPage(page + 1)}>
                    Next
                  </button>
                </div>
              )}
              {test.length > 0 && (
                <details className="aside">
                  <summary className="small muted">
                    {test.length} test accounts from the end-to-end tests, with no stake, are not ranked here
                  </summary>
                  <LeaderboardTable raters={test} domain={domain} badges={badges} />
                </details>
              )}
            </>
            );
          }}
        </Loadable>
      </section>
      <AIvsExperts />
      <SealTimes />
      <Footer />
    </>
  );
}
