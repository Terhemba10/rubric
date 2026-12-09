"use client";

import Link from "next/link";
import { CasesTable } from "@/components/cases";
import { Footer, Loadable, PageHeader } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { isUpcoming, loadOpenCases } from "@/lib/cases";
import { getHeight } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";

export default function OpenCases() {
  const { address, version } = useWallet();
  const cases = useQuery(`cases:${version}`, async () => ({ list: await loadOpenCases(), height: await getHeight() }));
  return (
    <>
      <PageHeader title="Open cases" intro="Every case that is not settled yet. Times are estimates from the block height." />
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
                  <h2>Upcoming · needs 3 raters</h2>
                  <span className="small muted">
                    These cases have no jury yet. A jury of 3 is drawn once enough raters have staked at least 1 GNOT and waited out
                    the 10-minute activation delay. Register and stake on <Link href="/me">My record</Link> to be eligible.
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
