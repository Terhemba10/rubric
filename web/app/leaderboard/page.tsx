"use client";

import { useState } from "react";
import { LeaderboardTable } from "@/components/leaderboard";
import { Section } from "@/components/section";
import { Footer, Loadable, PageHeader } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { getLeaderboard, getLeaderboardSize } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";

const PAGE = 25;

export default function Leaderboard() {
  const { version } = useWallet();
  const [page, setPage] = useState(0);
  const board = useQuery(`board:${page}:${version}`, async () => ({
    raters: await getLeaderboard(page * PAGE, PAGE),
    size: await getLeaderboardSize(),
  }));
  return (
    <>
      <PageHeader
        title="Leaderboard"
        intro="Ranked on chain by agreement with the final jury, then number of counted votes, then stake won or lost."
      />
      <Section name="leaderboard" label="Full ranking">
        <Loadable query={board} isEmpty={(d) => d.size === 0} empty={<span className="muted">No raters yet.</span>}>
          {({ raters, size }) => (
            <>
              <LeaderboardTable raters={raters} offset={page * PAGE} />
              {size > PAGE && (
                <div className="pager">
                  <button type="button" className="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
                    Previous
                  </button>
                  <span className="small muted">
                    {page * PAGE + 1}–{Math.min(size, (page + 1) * PAGE)} of {size}
                  </span>
                  <button type="button" className="button" disabled={(page + 1) * PAGE >= size} onClick={() => setPage(page + 1)}>
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </Loadable>
      </Section>
      <Footer />
    </>
  );
}
