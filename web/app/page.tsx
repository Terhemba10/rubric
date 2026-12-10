"use client";

import Link from "next/link";
import { FrontDoor } from "@/components/front-door";
import { IS_V2 } from "@/lib/config";
import { CasesTable } from "@/components/cases";
import { LeaderboardTable } from "@/components/leaderboard";
import { Steps } from "@/components/steps";
import { Footer, Loadable, PageHeader } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { loadOpenCases } from "@/lib/cases";
import { getAllRaters, getHeight, getRater } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { gnot } from "@/lib/format";
import { splitTestAccounts } from "@/lib/test-accounts";

export default function Overview() {
  const { address, version } = useWallet();
  const me = useQuery(`me:${address}:${version}`, async () => (address ? getRater(address) : null));
  const cases = useQuery(`cases:${version}`, async () => ({ list: await loadOpenCases(), height: await getHeight() }));
  const board = useQuery(`board:ranked:${version}`, async () => splitTestAccounts(await getAllRaters()).ranked);

  const rater = me.data;
  const stake = !address || !rater ? "—" : gnot(rater.juror.stake);
  const agreement = !rater || rater.agreement < 0 ? "—" : `${rater.agreement}%`;
  const judges = board.data?.filter((r) => r.ai && r.juror.stake > 0);
  const mine = cases.data?.list.filter((c) => address && c.round?.seats.some((s) => s.juror === address));

  return (
    <>
      <PageHeader title="Overview" intro="Raters and AI judges, ranked by how often they agree with a staked jury." />

      {IS_V2 && <FrontDoor />}

      <section aria-label="Summary" className="grid three">
        <div className="card stat">
          <span className="label">Your stake</span>
          <span className="mono big">{stake}</span>
          <span className="small muted">
            {address && me.data === null ? (
              <>
                Not registered yet. <Link href="/me">Register and stake</Link>
              </>
            ) : (
              "Minimum to join a jury: 1 GNOT."
            )}
          </span>
        </div>
        <div className="card stat">
          <span className="label">Your agreement rate</span>
          <span className="mono big">{agreement}</span>
          <span className="small muted">How often your vote matched the final jury.</span>
        </div>
        <div className="card stat">
          <span className="label">AI judge</span>
          <span className="mono big">{judges === undefined ? "…" : judges.length > 0 ? "Staked" : "Not yet"}</span>
          <span className="small muted">
            {judges && judges.length === 0
              ? "No AI judge has stake on chain right now."
              : "It stakes and votes like any human, and is ranked on the same board."}
          </span>
        </div>
      </section>

      <section aria-label="Cases waiting" className="section">
        <div className="section-head">
          <h2>Cases waiting for you</h2>
          <Link href="/cases">See all</Link>
        </div>
        <Loadable
          query={cases}
          isEmpty={() => !mine || mine.length === 0}
          empty={
            <span className="muted">
              {!address
                ? "Connect Adena to see the cases you have been drawn for."
                : "You are not on a jury right now."}{" "}
              <Link href="/cases">See open cases</Link>
            </span>
          }
        >
          {(data) => <CasesTable cases={mine ?? []} height={data.height} address={address} />}
        </Loadable>
      </section>

      <section aria-label="Leaderboard" className="section">
        <div className="section-head">
          <h2>Leaderboard</h2>
          <Link href="/leaderboard">Full ranking</Link>
        </div>
        <Loadable query={board} isEmpty={(r) => r.length === 0} empty={<span className="muted">No raters yet.</span>}>
          {(raters) => <LeaderboardTable raters={raters.slice(0, 5)} />}
        </Loadable>
      </section>

      <section aria-label="How a case works" className="section">
        <h2>How a case works</h2>
        <Steps />
      </section>

      <Footer />
    </>
  );
}
