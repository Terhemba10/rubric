"use client";

import { isRank } from "@/lib/rank";
import { explainSeat } from "@/lib/front-door";
import { domainLabel, domainOf, isSensitive, resultLabel, SENSITIVE_BANNER, waitingForExperts } from "@/lib/domains";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { type CaseView } from "@/lib/cases";
import { getAppealFee, getConfig, getHeight, getPublicDrawHeight, getRater, getRequest, getRequestForCase, getRound, getTask } from "@/lib/chain/reads";
import type { JuryConfig, RaterInfo, RequestInfo, RoundInfo, SeatInfo, TaskInfo } from "@/lib/chain/types";
import { commitHash, downloadVote, loadVotes, markFinal, parseBackup, prepareSeal, revealCandidates, saveVote, type SealedVote } from "@/lib/client/salt";
import { useQuery } from "@/lib/client/useQuery";
import { CHAIN_NAME, IS_V2, REALM_URL, RECLAIM_BLOCKS, VOTE_ABSTAIN } from "@/lib/config";
import { caseLabel, gnot, kindLabel, PHASE_LABEL, roughly, shortAddress, signedGnot, voteLabel } from "@/lib/format";
import { timeLeft } from "./cases";
import { Answers, Guidelines, PromptCard, Rubric } from "./task-view";
import { ErrorAlert, Footer, Loadable, Pill, WalletButton, WalletError } from "./ui";
import { useAction } from "./use-action";
import { useChainDown } from "./chain-banner";
import { WalletBar } from "./wallet-bar";
import { useWallet } from "./wallet";

type Data = {
  view: CaseView;
  rounds: RoundInfo[];
  height: number;
  config: JuryConfig;
  jurors: Map<string, RaterInfo>;
  appealFee: number | null;
  /** v1 only: the block from which anyone may draw; 0 in v2, where only a registered drawer can */
  publicDraw: number;
  /** v2: the request a posted case came from */
  request: RequestInfo | null;
  /** v2: the AI judge that wrote the reasoning */
  reasoner: RaterInfo | null;
};

/** The request behind a case someone else posted (v2), for the reclaim timer. */
async function postedRequest(task: TaskInfo): Promise<RequestInfo | null> {
  if (!IS_V2 || !task.requester) return null;
  const requestId = await getRequestForCase(task.id);
  return requestId > 0 ? getRequest(requestId) : null;
}

/** An extra read: if it fails or is slow the page still shows, with a placeholder for that part only. */
export async function soft<T>(read: Promise<T> | T, fallback: T, ms = 8_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([Promise.resolve(read), new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), ms); })]);
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

let lastConfig: JuryConfig | undefined;

async function load(id: number): Promise<Data | null> {
  // First wave, all at once: the case, its first round (most cases have one), the block height and the settings.
  const [task, round0, height, config] = await Promise.all([
    getTask(id),
    soft(getRound(id, 0), null),
    getHeight(),
    // The settings hardly ever change: a read that fails or hangs reuses the last good one.
    lastConfig ? soft(getConfig(), lastConfig) : getConfig(),
  ]);
  if (!task) return null;
  const last = task.case.rounds - 1;
  const view: CaseView = { task, round: task.case.rounds <= 0 ? null : last === 0 ? (round0 ?? await getRound(id, 0)) : await getRound(id, last) };
  // Independent reads go out together: one after another a case page took a quarter of a minute on Onyx.
  const [earlier, people, appealFee, publicDraw, request, reasoner] = await Promise.all([
    soft(Promise.all(Array.from({ length: Math.max(0, view.task.case.rounds - 1) }, (_, i) => (i === 0 ? round0 : getRound(id, i)))), []),
    Promise.all((view.round?.seats ?? []).map((s) => soft(getRater(s.juror), null))),
    view.task.case.phase === "appeal" ? soft(getAppealFee(id), null) : null,
    !IS_V2 && view.task.case.phase === "open" ? soft(getPublicDrawHeight(id), 0) : 0,
    soft(postedRequest(view.task), null, 3_000),
    view.task.reasonBy ? soft(getRater(view.task.reasonBy), null) : null,
  ]);
  lastConfig = config;
  const rounds = [...earlier, view.round].filter((r): r is RoundInfo => r !== null);
  return {
    view,
    rounds,
    height,
    config,
    jurors: new Map(people.filter((r): r is RaterInfo => r !== null).map((r) => [r.address, r])),
    appealFee,
    publicDraw,
    request,
    reasoner,
  };
}

export function CaseScreen({ id }: { id: number | null }) {
  const { version } = useWallet();
  // The key leaves out `version`: after a transaction the case is read again without blanking the page.
  const query = useQuery(`case:${id}`, async () => (id === null ? null : load(id)), 8_000);
  const seen = useRef(version);
  const { reload } = query;
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    reload();
  }, [version, reload]);
  return (
    <>
      <div className="topline">
        <Link href="/cases">← Back to open cases</Link>
        <span className="network-name">
          <span className="green-dot" />
          {CHAIN_NAME}
        </span>
      </div>
      <WalletError />
      <Loadable query={query} isEmpty={(d) => d === null} empty={<span className="muted">There is no case with that number.</span>}>
        {(data) => <Case data={data!} />}
      </Loadable>
      <Footer />
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="stack tight">
      <span className="label">{label}</span>
      {children}
    </div>
  );
}

function Case({ data }: { data: Data }) {
  const { view, height, config } = data;
  const { task, round } = view;
  const { address } = useWallet();
  const seat = round?.seats.find((s) => s.juror === address) ?? null;
  const [picked, setPicked] = useState<number | null>(null);
  const [mine, setMine] = useState<SealedVote | null>(null);
  const phase = task.case.phase;
  const canPick = phase === "commit" && !!seat && !seat.committed;
  const stored = seat && address && round ? revealCandidates(loadVotes(task.id, round.index, address))[0] : undefined;
  const shown = picked ?? mine?.vote ?? (seat?.committed ? (stored?.vote ?? null) : null);

  return (
    <>
      <WalletBar seated={round && (phase === "commit" || phase === "reveal") ? round.seats.map((s) => s.juror) : undefined} />
      <header className="page-header end">
        <div className="stack tight">
          <span className="mono small muted">
            CASE {caseLabel(task.id)} · {task.format === "text" ? "" : `${task.format} · `}{kindLabel(task.kind)} · {task.category}
            {task.case.rounds > 1 ? ` · appeal round ${task.case.rounds - 1}` : ""}
          </span>
          <h1>{task.question}</h1>
        </div>
        <div className="facts">
          <Fact label="Phase">
            <span className="strong accent-text">{phase === "open" && task.case.rounds === 0 ? "Upcoming" : PHASE_LABEL[phase]}</span>
          </Fact>
          {IS_V2 && task.panel > 0 && (
            <Fact label="Panel">
              <span className="mono">{task.panel} jurors</span>
              {task.expertsOnly && <span className="small accent-text strong">Experts only</span>}
            </Fact>
          )}
          <Fact label="Time left">
            <span className="mono">{timeLeft(view, height)}</span>
          </Fact>
          <Fact label={seat ? "Your stake at risk" : "Stake at risk per seat"}>
            <span className="mono">{gnot((config.lockAmount * config.penaltyBps) / 10_000)}</span>
            <span className="small muted">{gnot(config.lockAmount)} locked</span>
          </Fact>
        </div>
      </header>

      {isSensitive(task.category) && <p className="banner" role="note">{SENSITIVE_BANNER}</p>}

      <Phases phase={phase} />

      <div className="pin-scope">
        <PromptCard task={task} footer={IS_V2 ? undefined : <span className="small muted">Public calibration task posted by the realm owner. No client data.</span>} />

        <Answers task={task} picked={shown} canPick={canPick} onPick={(v) => setPicked(v === 0 ? null : v)} />
      </div>

      <Guidelines task={task} />
      <Rubric text={task.rubric} />

      <Action data={data} seat={seat} picked={picked} onSealed={setMine} />

      <Jury data={data} />
      {IS_V2 && <Reasoning data={data} />}
      {data.rounds.some((r) => r.tallied) && <Counted data={data} />}
      <p className="small muted">
        <a href={`${REALM_URL}:case/${task.id}`} target="_blank" rel="noreferrer">
          Check this case on Gno.land ↗
        </a>
      </p>
    </>
  );
}

function Phases({ phase }: { phase: TaskInfo["case"]["phase"] }) {
  if (phase === "cancelled") return <div className="card blank muted">This case was cancelled before a jury was drawn.</div>;
  const now = { open: 0, commit: 1, reveal: 2, appeal: 3, final: 3 }[phase];
  const labels = ["1 · Drawn", "2 · Commit", "3 · Reveal", phase === "appeal" ? "4 · Appeal window" : "4 · Settled"];
  return (
    <ol className="phases" aria-label="Case phases">
      {labels.map((label, i) => (
        <li key={label} className={i === now ? "now" : i < now ? "done" : ""} aria-current={i === now ? "step" : undefined}>
          {label}
        </li>
      ))}
    </ol>
  );
}

function Box({ tone, title, text, children }: { tone?: "done"; title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className={tone === "done" ? "card panel action done" : "card panel action"}>
      <div className="stack tight grow">
        <span className="strong">{title}</span>
        <span className="small">{text}</span>
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}

function Action({
  data,
  seat,
  picked,
  onSealed,
}: {
  data: Data;
  seat: SeatInfo | null;
  picked: number | null;
  onSealed: (v: SealedVote) => void;
}) {
  const { view, appealFee } = data;
  const { task, round } = view;
  const { status, address, call } = useWallet();
  const { busy, error, run } = useAction();
  const chainDown = useChainDown();
  const phase = task.case.phase;
  const id = String(task.id);

  if (phase === "final") {
    return (
      <Box
        tone="done"
        title={`Settled: ${task.case.ruling ? voteLabel(task.kind, task.case.ruling) : "no majority"}`}
        text={
          seat ? (
            <>
              Your seat: {resultLabel(seat.result)}{seat.result === "near" ? "." : `, ${signedGnot(seat.delta)}.`}
              <br />
              <strong>Why did I win or lose?</strong> {explainSeat(task.kind, seat.result, seat.vote, task.case.ruling)}
            </>
          ) : (
            "The ruling and every vote are public."
          )
        }
      />
    );
  }

  if (phase === "cancelled") return null;

  if (status !== "connected" || !address) {
    return (
      <Box
        title={status === "mobile" ? "View only on this device" : "Connect to take part"}
        text={
          status === "mobile"
            ? "You can read every case here. Voting needs desktop Chrome with Adena."
            : "Connect Adena to see whether you are on this jury."
        }
      >
        {status !== "mobile" && <WalletButton />}
      </Box>
    );
  }

  const advance = task.case.needsAdvance && (
    <button type="button" className="button" disabled={busy} onClick={() => run(() => call("Advance", [id]))}>
      {phase === "appeal" ? "Settle the case" : "Move the case on"}
    </button>
  );
  const problemWith = (retry?: () => void) => <ErrorAlert error={error} onRetry={retry} />;
  const wrap = (box: ReactNode, retry?: () => void) => (
    <>
      {box}
      {problemWith(retry)}
    </>
  );

  if (phase === "open") return wrap(<WaitingBox data={data} busy={busy} run={run} advance={advance} />);

  if (!round) return null;

  if (phase === "commit" && seat && !seat.committed) {
    const seal = () =>
      run(async () => {
        if (picked === null) return;
        // The salt is made once and saved first. The file goes to the user BEFORE Adena opens, so a vote can never be sealed without a copy.
        const { entry } = prepareSeal(task.id, round.index, address, picked);
        downloadVote(entry);
        await call("Commit", [id, await commitHash(entry.vote, entry.salt, address)], 0, address);
        const vote = markFinal(entry);
        onSealed(vote);
      });
    return wrap(
      <>
        <Box
          title="Seal your vote"
          text="Your choice is locked with a secret. Adena asks you to sign once. The secret is saved in this browser so you can reveal later."
        >
          <button type="button" className="button primary" disabled={picked === null || busy || chainDown} onClick={seal}>
            {busy ? "Waiting for Adena…" : picked === null ? (task.kind === "ab" ? "Pick an answer first" : isRank(task.kind) ? "Rank every answer first" : "Pick a score first") : `Seal vote for ${voteLabel(task.kind, picked)}`}
          </button>
        </Box>
        <p className="alert warning">
          Keep your salt. Without it you cannot reveal, and you lose part of your stake. After sealing, download a backup.
        </p>
      </>,
      seal,
    );
  }

  if (phase === "commit" && seat?.committed) {
    return wrap(
      <Box tone="done" title="Vote sealed on chain" text="Nobody can see your choice until the reveal phase. Come back to reveal it, or you lose part of your stake.">
        <Backup caseId={task.id} round={round.index} address={address} />
      </Box>,
    );
  }

  if (phase === "reveal" && seat?.committed && !seat.revealed) {
    return wrap(<Reveal task={task} round={round.index} address={address} busy={busy} run={run} advance={advance} />);
  }

  if (phase === "appeal") {
    return wrap(
      <Box
        title={`Votes counted: ${round.winner ? voteLabel(task.kind, round.winner) : "no majority"}`}
        text={
          appealFee === null
            ? "The appeal window is open."
            : `Anyone can ask for a bigger jury while the window is open. The fee, ${gnot(appealFee)}, joins the reward.`
        }
      >
        {appealFee !== null && !task.case.needsAdvance && (
          <button type="button" className="button" disabled={busy} onClick={() => run(() => call("Appeal", [id], appealFee))}>
            Appeal for {gnot(appealFee)}
          </button>
        )}
        {advance}
      </Box>,
    );
  }

  if (!seat) {
    return wrap(
      <Box title="You are not on this jury" text="Jurors are drawn at random from staked raters.">
        {advance}
      </Box>,
    );
  }

  return wrap(
    <Box
      tone={seat.revealed ? "done" : undefined}
      title={seat.revealed ? "Vote revealed" : "The commit phase is over"}
      text={seat.revealed ? "The votes are counted when the reveal phase ends." : "No vote was sealed for your seat."}
    >
      {advance}
    </Box>,
  );
}

/** An open case with no jury yet. v1: the drawer, then anyone. v2: only a registered drawer, and a reclaim after 3 days. */
function WaitingBox({
  data,
  busy,
  run,
  advance,
}: {
  data: Data;
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  advance: ReactNode;
}) {
  const { height, publicDraw, request, view } = data;
  const { task } = view;
  const { address, call } = useWallet();
  if (IS_V2) {
    const reclaimAt = request && request.status === "approved" ? request.decidedAt + RECLAIM_BLOCKS : 0;
    const mine = !!address && address === task.requester;
    const ready = reclaimAt > 0 && height >= reclaimAt;
    const needExperts = waitingForExperts(task, task.case.phase);
    return (
      <Box
        title={needExperts ?? "Waiting for the drawer"}
        text={needExperts ? `Only raters with the ${domainLabel(domainOf(task.category))} expert badge can judge this task. The drawer draws the jury once enough of them have joined. ` + (task.requester ? "If no jury is drawn within 3 days of approval, the requester can take back the reward and the deposit." : "") : 
          task.requester
            ? `The drawer draws the jury, then the requester's deposit is returned. If no jury is drawn within 3 days of approval (${
                ready ? "that time has passed" : reclaimAt ? `about ${roughly(reclaimAt - height)} left` : "from the approval block"
              }), the requester can take back the reward and the deposit.`
            : "The drawer draws the jury. Nobody else can."
        }
      >
        {mine && ready && (
          <button type="button" className="button" disabled={busy} onClick={() => run(() => call("ReclaimUndrawn", [String(task.id)]))}>
            Reclaim reward and deposit
          </button>
        )}
        {advance}
      </Box>
    );
  }
  const open = publicDraw > 0 && height >= publicDraw;
  return (
    <Box
      title="Waiting for a jury"
      text={
        open
          ? "The drawer has not drawn this jury in time, so anyone may do it now."
          : publicDraw > 0
            ? `The drawer draws the jury. If it has not within about ${roughly(publicDraw - height)}, anyone can.`
            : "The jury is drawn by a wallet call."
      }
    >
      {open && (
        <button type="button" className="button primary" disabled={busy} onClick={() => run(() => call("Draw", [String(task.id), ""]))}>
          Draw the jury
        </button>
      )}
      {advance}
    </Box>
  );
}

/** The AI judge's short note. Shown only once the realm has it, which is after the count. */
function Reasoning({ data }: { data: Data }) {
  const { task } = data.view;
  const counted = task.case.phase === "appeal" || task.case.phase === "final";
  if (!task.reasoning) {
    return (
      <p className="small muted">
        {counted
          ? "The AI judge has not added its reasoning yet."
          : "The AI judge's reasoning is shown after the count, never before."}
      </p>
    );
  }
  return (
    <section className="section" aria-label="AI judge reasoning">
      <h2>AI judge&apos;s reasoning</h2>
      <div className="card panel">
        <p className="answer">{task.reasoning}</p>
        <span className="small muted">
          Written after the count by{" "}
          <Link href={`/evaluator/${task.reasonBy}`} className="mono">
            {shortAddress(task.reasonBy)}
          </Link>
          {data.reasoner?.model ? ` · ${data.reasoner.model}` : ""}. It explains a vote that was already counted and changes nothing.
        </span>
      </div>
    </section>
  );
}

function Backup({ caseId, round, address }: { caseId: number; round: number; address: string }) {
  const vote = revealCandidates(loadVotes(caseId, round, address))[0];
  if (!vote) return <span className="small">This browser has no salt for this vote. Use your backup file at reveal time.</span>;
  return (
    <button type="button" className="button" onClick={() => downloadVote(vote)}>
      Download my salt
    </button>
  );
}

function Reveal({
  task,
  round,
  address,
  busy,
  run,
  advance,
}: {
  task: TaskInfo;
  round: number;
  address: string;
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  advance: ReactNode;
}) {
  const { call } = useWallet();
  const chainDown = useChainDown();
  const [restored, setRestored] = useState<SealedVote | null>(null);
  const votes = restored ? revealCandidates([restored, ...loadVotes(task.id, round, address)]) : revealCandidates(loadVotes(task.id, round, address));
  const vote = votes[0];
  const reveal = () =>
    run(async () => {
      let last: unknown;
      // The finalized salt first, then every other one saved for this seat.
      for (const v of votes) {
        try {
          await call("Reveal", [String(task.id), String(v.vote), v.salt], 0, address);
          return;
        } catch (err) {
          last = err;
          if (!String(err).includes("commitment")) throw err;
        }
      }
      if (votes.length > 1 || String(last).includes("commitment")) {
        throw new Error("None of the salts saved in this browser opens your sealed vote. Load the salt backup file that was downloaded when you sealed it.");
      }
      throw last;
    });
  const restore = (file: File | undefined) =>
    run(async () => {
      if (!file) return;
      const v = parseBackup(await file.text(), task.id, round, address);
      saveVote(v);
      setRestored(v);
    });
  if (!vote) {
    return (
      <Box
        title="Your salt is not in this browser"
        text="Load the backup file you downloaded when you sealed the vote. Without it you cannot reveal and will lose part of your stake."
      >
        <label className="button primary file-button">
          Load salt backup
          <input type="file" accept="application/json" className="visually-hidden" onChange={(e) => void restore(e.target.files?.[0])} />
        </label>
        {advance}
      </Box>
    );
  }
  return (
    <Box
      title="Reveal your vote"
      text={`You sealed ${vote.vote === VOTE_ABSTAIN ? "an abstention" : voteLabel(task.kind, vote.vote)}. Reveal it before the time runs out, or you lose part of your stake.`}
    >
      <button type="button" className="button" onClick={() => downloadVote(vote)}>
        Download my salt
      </button>
      <button type="button" className="button primary" disabled={busy || chainDown} onClick={reveal}>
        {busy ? "Waiting for Adena…" : "Reveal"}
      </button>
    </Box>
  );
}

function Jury({ data }: { data: Data }) {
  const { view, jurors } = data;
  const { task, round } = view;
  if (!round) return null;
  const ai = round.seats.some((s) => jurors.get(s.juror)?.ai);
  return (
    <section className="section" aria-label="Jury">
      <h2>This jury · {round.seats.length} seats</h2>
      <div className="seats">
        {round.seats.map((s) => {
          const [tone, text] = round.tallied
            ? s.revealed
              ? (["accent", voteLabel(task.kind, s.vote)] as const)
              : (["loss", s.committed ? "No reveal" : "No vote"] as const)
            : s.revealed
              ? (["success", "Revealed"] as const)
              : s.committed
                ? (["success", "Sealed"] as const)
                : (["neutral", "Waiting"] as const);
          return (
            <div key={s.juror} className="card seat">
              <Link href={`/evaluator/${s.juror}`} className="mono small">
                {shortAddress(s.juror)}
              </Link>
              {jurors.get(s.juror)?.ai && <span className="small muted">AI judge</span>}
              <Pill tone={tone}>{text}</Pill>
            </div>
          );
        })}
      </div>
      <span className="small muted">
        {ai
          ? task.case.phase === "commit"
            ? "The AI judge sits on this jury like any other juror, and its vote stays sealed until it reveals, like everyone else's."
            : "The AI judge sat on this jury like any other juror and revealed its vote like everyone else."
          : "Jurors are drawn at random from staked raters."}
      </span>
    </section>
  );
}

function Counted({ data }: { data: Data }) {
  const { task } = data.view;
  return (
    <section className="section" aria-label="Counted rounds">
      <h2>Counted votes</h2>
      <div className="card table-card" tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens">
        <table style={{ minWidth: 520 }}>
          <thead>
            <tr>
              <th>ROUND</th>
              <th>TALLY</th>
              <th>WINNER</th>
              <th>ABSTAINED</th>
            </tr>
          </thead>
          <tbody>
            {data.rounds
              .filter((r) => r.tallied)
              .map((r) => (
                <tr key={r.index}>
                  <td className="mono">{r.index + 1}</td>
                  <td className="mono">
                    {r.tally
                      .map((n, v) => (v === 0 || n === 0 ? null : `${voteLabel(task.kind, v)}: ${n}`))
                      .filter(Boolean)
                      .join(" · ") || "no votes"}
                  </td>
                  <td>{r.winner ? voteLabel(task.kind, r.winner) : "No majority"}</td>
                  <td className="mono">{r.abstained}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
