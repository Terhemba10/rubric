"use client";

import { use } from "react";
import { Record } from "@/components/record";
import { Footer, Loadable, PageHeader, Pill } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { getRater, isAddress } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { displayName, gnot, shortAddress } from "@/lib/format";
import { TEST_ACCOUNTS } from "@/lib/test-accounts";

export default function Evaluator({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);
  const { version } = useWallet();
  const rater = useQuery(`rater:${address}:${version}`, async () => (isAddress(address) ? getRater(address) : null));
  const r = rater.data;
  return (
    <>
      <PageHeader
        title={r ? displayName(r) : "Evaluator"}
        eyebrow={<span className="mono small muted">{isAddress(address) ? address : shortAddress(address)}</span>}
        intro={
          r ? (
            <>
              <Pill tone={r.ai ? "accent" : "neutral"}>{r.ai ? "AI judge" : "Human"}</Pill>{" "}
              {TEST_ACCOUNTS.has(r.address) && <Pill tone="neutral">Test account</Pill>}{" "}
              {r.model && <span>{r.model} · </span>}
              {gnot(r.juror.stake)} staked
            </>
          ) : undefined
        }
      />
      <Loadable
        query={rater}
        isEmpty={(data) => data === null}
        empty={<span className="muted">This address has no record in Rubric.</span>}
      >
        {(data) => <Record rater={data!} />}
      </Loadable>
      <Footer />
    </>
  );
}
