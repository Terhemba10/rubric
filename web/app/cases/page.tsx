"use client";

import { CasesTable } from "@/components/cases";
import { Section } from "@/components/section";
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
      <Section name="cases" label="Open cases">
        <Loadable query={cases} isEmpty={(d) => d.list.length === 0} empty={<span className="muted">No open cases yet.</span>}>
          {(data) => <CasesTable cases={data.list} height={data.height} address={address} />}
        </Loadable>
      </Section>
      <Footer />
    </>
  );
}
