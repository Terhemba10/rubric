import { currentRealm } from "./realm";

export const INDEXER_URL = "https://indexer.onyx.testnets.gno.land/graphql/query";

export type CommitEvent = { height: number; caseId: number; rater: string };

/** Every sealed vote of this realm: the block it was sealed in, the case and the rater. */
export async function getCommitEvents(): Promise<CommitEvent[]> {
  const query = `{ getTransactions(where:{response:{events:{GnoEvent:{type:{eq:"Commit"}, pkg_path:{eq:"${currentRealm()}"}}}}}){ block_height response{ events{ ... on GnoEvent{ type attrs{key value} } } } } }`;
  const res = await fetch(INDEXER_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }) });
  if (!res.ok) throw new Error(`indexer ${res.status}`);
  const body = (await res.json()) as { data?: { getTransactions: { block_height: number; response: { events: { type?: string; attrs?: { key: string; value: string }[] }[] } }[] } };
  const out: CommitEvent[] = [];
  for (const tx of body.data?.getTransactions ?? []) {
    for (const ev of tx.response.events) {
      if (ev.type !== "Commit") continue;
      const attr = (k: string) => ev.attrs?.find((a) => a.key === k)?.value ?? "";
      out.push({ height: tx.block_height, caseId: Number(attr("case")), rater: attr("rater") });
    }
  }
  return out;
}
