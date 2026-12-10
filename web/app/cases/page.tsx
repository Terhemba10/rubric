"use client";

import Link from "next/link";
import { CasesTable } from "@/components/cases";
import { Footer, Loadable, PageHeader } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { isUpcoming, loadOpenCases } from "@/lib/cases";
import { getConfig, getHeight } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { DrawnBanner } from "@/components/drawn-banner";
import { gnot, roughly } from "@/lib/format";
import { IS_V2 } from "@/lib/config";

export default function OpenCases() {
  const { address, version } = useWallet();
  const cases = useQuery("cases", async () => ({ list: await loadOpenCases(), height: await getHeight(), config: await getConfig() }), 12_000, version);
  return (
    <>
      <PageHeader title="Open cases" intro="Every case that is not settled yet. Times are estimates from the block height." />
      <DrawnBanner />
      <Loadable query={cases} isEmpty={(d) => d.list.length === 0} empty={<span className="muted">No open cases yet.</span>}>
        {(data) => {
          const running = data.list.filter((c) => !isUpcoming(c));
          const upcoming = data.list.filter(isUpcoming);
          return (
            <>
              <section aria-label="Open cases" className="section">
                {running.length > 0 ? (
                  <CasesTable cases={running} height={data.height} address={address} />
                ) : (
                  <span className="muted">No case has a jury right now.</span>
                )}
              </section>
              {upcoming.length > 0 && (
                <section aria-label="Upcoming cases" className="section">
                  <h2>Upcoming · needs {data.config.initialJurors} raters</h2>
                  <span className="small muted">
                    These cases have no jury yet. A jury of {data.config.initialJurors} is drawn once enough raters have staked at least{" "}
                    {gnot(data.config.minStake)} and waited out the {roughly(data.config.activationBlocks)} activation delay. Register and stake on <Link href="/me">My record</Link> to be eligible.
                    {IS_V2 &&
                      " The jury is drawn by the drawer, a registered wallet; nobody else can draw. If no jury is drawn within about 3 days of approval, the person who posted the task can take back the reward and the deposit."}
                  </span>
                  <CasesTable cases={upcoming} height={data.height} address={address} />
                </section>
              )}
            </>
          );
        }}
      </Loadable>
      <Footer />
    </>
  );
}
