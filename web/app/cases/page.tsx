"use client";

import { CasesTable } from "@/components/cases";
import { Footer, Loadable, PageHeader } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { loadOpenCases } from "@/lib/cases";
import { getHeight } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";

export default function OpenCases() {
  const { address, version } = useWallet();
  const cases = useQuery(`cases:${version}`, async () => ({ list: await loadOpenCases(), height: await getHeight() }));
  return (
    <>
      <PageHeader title="Open cases" intro="Every case that is not settled yet. Times are estimates from the block height." />
      <section aria-label="Open cases" className="section">
        <Loadable query={cases} isEmpty={(d) => d.list.length === 0} empty={<span className="muted">No open cases yet.</span>}>
          {(data) => <CasesTable cases={data.list} height={data.height} address={address} />}
        </Loadable>
      </section>
      <Footer />
    </>
  );
}
