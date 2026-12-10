"use client";

import Link from "next/link";
import { getAllRequests, getHeight, getRound, getTask } from "@/lib/chain/reads";
import type { RequestInfo, RoundInfo, TaskInfo } from "@/lib/chain/types";
import { useQuery } from "@/lib/client/useQuery";
import { DEPOSIT_UGNOT, RECLAIM_BLOCKS, SMALL_TX_UGNOT, SPAM_FEE_UGNOT } from "@/lib/config";
import { caseLabel, gnot, kindLabel, roughly, voteLabel } from "@/lib/format";
import { requestStage, REQUEST_STAGES } from "@/lib/front-door";
import { STATUS_TONE } from "./review-queue";
import { Footer, Loadable, PageHeader, Pill, WalletButton } from "./ui";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";

type Mine = { request: RequestInfo; task: TaskInfo | null; round: RoundInfo | null };

/** Every request is public; the chain has no lookup by requester, so this reads them all and keeps the connected address's. */
async function loadMine(address: string) {
  const [all, height] = await Promise.all([getAllRequests(), getHeight()]);
  const mine = all.filter((r) => r.task.requester === address);
  const rows: Mine[] = await Promise.all(
    mine.map(async (request) => {
      if (request.caseID === 0) return { request, task: null, round: null };
      const task = await getTask(request.caseID);
      const round = task && task.case.rounds > 0 ? await getRound(request.caseID, task.case.rounds - 1) : null;
      return { request, task, round };
    }),
  );
  return { rows, height };
}

function Row({ row, height }: { row: Mine; height: number }) {
  const { call } = useWallet();
  const { busy, error, run } = useAction();
  const { request: r, task, round } = row;
  const id = String(r.id);
  const undrawn = r.status === "approved" && !!task && task.case.rounds === 0 && task.case.phase === "open";
  const reclaimAt = r.decidedAt + RECLAIM_BLOCKS;
  const ready = height >= reclaimAt;
  const counted = round?.tallied ? round : null;
  const verdict =
    task && task.case.phase === "final"
      ? task.case.ruling > 0
        ? voteLabel(task.kind, task.case.ruling)
        : "no majority"
      : null;
  return (
    <div className="card panel">
      <div className="field-row">
        <div className="stack tight">
          <span className="small muted mono">
            REQUEST #{r.id} · {r.task.format === "text" ? "" : `${r.task.format} · `}{kindLabel(r.task.kind)} · {r.task.category}
          </span>
          <span className="strong">{r.task.question}</span>
        </div>
        <Pill tone={STATUS_TONE[r.status] ?? "neutral"}>{r.status}</Pill>
      </div>
      <ol className="phases" aria-label="Request progress">
        {REQUEST_STAGES.map((label, i) => {
          const now = requestStage(r.status, task);
          return (
            <li key={label} className={i === now ? "now" : i < now ? "done" : ""} aria-current={i === now ? "step" : undefined}>
              {label}
            </li>
          );
        })}
      </ol>
      <span className="small muted">
        Reward <span className="mono">{gnot(r.reward)}</span>
        {r.deposit > 0 ? <> · deposit held <span className="mono">{gnot(r.deposit)}</span></> : " · deposit returned or settled"}
      </span>
      {r.status === "pending" && (
        <>
          <span className="small">Waiting for the owner or a moderator.{r.reports > 0 ? ` It has ${r.reports} ${r.reports === 1 ? "report" : "reports"}.` : ""} Cancelling returns the reward and the deposit in full; the call itself costs about {gnot(SMALL_TX_UGNOT)} in gas.</span>
          <div className="actions">
            <button type="button" className="button" disabled={busy} onClick={() => window.confirm(`Cancel request #${r.id}? You get ${gnot(r.reward + r.deposit)} back.`) && void run(() => call("CancelRequest", [id]))}>
              Cancel request
            </button>
          </div>
        </>
      )}
      {r.status === "rejected" && (
        <span className="small">
          Rejected{r.spam ? " as spam" : ""}. {r.spam ? `You got back the reward and the deposit minus ${gnot(SPAM_FEE_UGNOT)}.` : "The reward and the deposit were sent back to you."}
        </span>
      )}
      {r.status === "approved" && task && (
        <div className="stack tight">
          <span className="small">
            Case <Link href={`/cases/${task.id}`} className="mono">{caseLabel(task.id)}</Link> · {task.case.phase === "open" && task.case.rounds === 0 ? "waiting for the drawer" : task.case.phase}
            {counted && <> · tally <span className="mono">{counted.tally.map((n, v) => (v === 0 || n === 0 ? null : `${voteLabel(task.kind, v)}: ${n}`)).filter(Boolean).join(" · ") || "no votes"}</span></>}
            {verdict && <> · verdict <strong>{verdict}</strong></>}
          </span>
          {undrawn && (
            <>
              <span className="small">
                {ready
                  ? `No jury was drawn within 3 days. You can take back the reward (${gnot(r.reward)}) and the deposit (${gnot(r.deposit || DEPOSIT_UGNOT)}); the case is cancelled. This works only while no jury has been drawn. The call costs about ${gnot(SMALL_TX_UGNOT)} in gas.`
                  : `Your deposit returns when the jury is drawn. If nothing is drawn within about ${roughly(reclaimAt - height)}, you can reclaim the reward and the deposit.`}
              </span>
              <div className="actions">
                <button type="button" className="button" disabled={!ready || busy} onClick={() => run(() => call("ReclaimUndrawn", [String(r.caseID)]))}>
                  Reclaim reward and deposit
                </button>
              </div>
            </>
          )}
          {task.reasoning && <span className="small muted">AI judge: {task.reasoning}</span>}
        </div>
      )}
      {r.status === "reclaimed" && <span className="small">No jury was drawn in time, so the reward and the deposit were sent back to you.</span>}
      {r.status === "cancelled" && <span className="small">You cancelled this request and got everything back.</span>}
      {error && <p className="alert loss" role="alert">{error}</p>}
    </div>
  );
}

export function MyRequestsPage() {
  const { address, status, version } = useWallet();
  const query = useQuery(`my-requests:${address}`, async () => (address ? loadMine(address) : null), 20_000, version);
  return (
    <>
      <PageHeader title="My requests" intro="The tasks you posted, where each one stands, and what has been refunded." />
      {!address ? (
        <div className="card blank">
          <span className="muted">{status === "mobile" ? "Voting needs desktop Chrome with Adena." : "Connect Adena to see your requests."}</span>
          {status !== "mobile" && <WalletButton />}
        </div>
      ) : (
        <Loadable query={query} isEmpty={(d) => d !== null && d.rows.length === 0} empty={<span className="muted">You have not posted a task. <Link href="/post">Post one</Link>.</span>}>
          {(d) =>
            d === null ? null : (
              <section className="section" aria-label="My requests">
                {d.rows.map((row) => (
                  <Row key={row.request.id} row={row} height={d.height} />
                ))}
              </section>
            )
          }
        </Loadable>
      )}
      <Footer />
    </>
  );
}
