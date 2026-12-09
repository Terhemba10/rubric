"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { loadCase, type CaseView } from "@/lib/cases";
import { getAppealFee, getConfig, getHeight, getPublicDrawHeight, getRater, getRound } from "@/lib/chain/reads";
import type { JuryConfig, RaterInfo, RoundInfo, SeatInfo, TaskInfo } from "@/lib/chain/types";
import { commitHash, downloadVote, loadVotes, newSalt, parseBackup, saveVote, type SealedVote } from "@/lib/client/salt";
import { useQuery } from "@/lib/client/useQuery";
import { CHAIN_NAME, REALM_PATH, REALM_URL, VOTE_ABSTAIN } from "@/lib/config";
import { caseLabel, gnot, kindLabel, PHASE_LABEL, roughly, shortAddress, signedGnot, voteLabel } from "@/lib/format";
import { timeLeft } from "./cases";
import { Footer, Loadable, Pill, WalletButton } from "./ui";
import { useWallet } from "./wallet";

type Data = {
  view: CaseView;
  rounds: RoundInfo[];
  height: number;
  config: JuryConfig;
  jurors: Map<string, RaterInfo>;
  appealFee: number | null;
  publicDraw: number;
};

async function load(id: number): Promise<Data | null> {
  const view = await loadCase(id);
  if (!view) return null;
  const earlier = await Promise.all(
    Array.from({ length: Math.max(0, view.task.case.rounds - 1) }, (_, i) => getRound(id, i)),
  );
  const rounds = [...earlier, view.round].filter((r): r is RoundInfo => r !== null);
  const people = await Promise.all((view.round?.seats ?? []).map((s) => getRater(s.juror)));
  return {
    view,
    rounds,
    height: await getHeight(),
    config: await getConfig(),
    jurors: new Map(people.filter((r): r is RaterInfo => r !== null).map((r) => [r.address, r])),
    appealFee: view.task.case.phase === "appeal" ? await getAppealFee(id).catch(() => null) : null,
    publicDraw: view.task.case.phase === "open" ? await getPublicDrawHeight(id) : 0,
  };
}

export function CaseScreen({ id }: { id: number | null }) {
  const { version } = useWallet();
  const query = useQuery(`case:${id}:${version}`, async () => (id === null ? null : load(id)), 8_000);
  return (
    <>
      <div className="topline">
        <Link href="/cases">← Back to open cases</Link>
        <span className="network-name">
          <span className="green-dot" />
          {CHAIN_NAME}
        </span>
      </div>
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
  const stored = seat && address && round ? loadVotes(task.id, round.index, address)[0] : undefined;
  const shown = picked ?? mine?.vote ?? (seat?.committed ? (stored?.vote ?? null) : null);

  return (
    <>
      <header className="page-header end">
        <div className="stack tight">
          <span className="mono small muted">
            CASE {caseLabel(task.id)} · {kindLabel(task.kind)} · {task.category}
            {task.case.rounds > 1 ? ` · appeal round ${task.case.rounds - 1}` : ""}
          </span>
          <h1>{task.question}</h1>
        </div>
        <div className="facts">
          <Fact label="Phase">
            <span className="strong accent-text">{phase === "open" && task.case.rounds === 0 ? "Upcoming" : PHASE_LABEL[phase]}</span>
          </Fact>
          <Fact label="Time left">
            <span className="mono">{timeLeft(view, height)}</span>
          </Fact>
          <Fact label={seat ? "Your stake at risk" : "Stake at risk per seat"}>
            <span className="mono">{gnot((config.lockAmount * config.penaltyBps) / 10_000)}</span>
            <span className="small muted">{gnot(config.lockAmount)} locked</span>
          </Fact>
        </div>
      </header>

      <Phases phase={phase} />

      <div className="card panel">
        <span className="label">Prompt</span>
        <p className="prompt">{task.prompt}</p>
        <span className="small muted">Public calibration task posted by the realm owner. No client data.</span>
      </div>

      <Answers task={task} picked={shown} canPick={canPick} onPick={setPicked} />

      <div className="card panel">
        <span className="label">Rubric</span>
        <ul className="rubric">
          {task.rubric.split(/\n+|(?<=[.?])\s+(?=[A-Z0-9])/).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <Action data={data} seat={seat} picked={picked} onSealed={setMine} />

      <Jury data={data} />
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

/** The pick button, only while a vote can still matter. */
const voting = (task: TaskInfo) => task.case.phase === "commit";

function Answers({
  task,
  picked,
  canPick,
  onPick,
}: {
  task: TaskInfo;
  picked: number | null;
  canPick: boolean;
  onPick: (vote: number) => void;
}) {
  if (task.kind === "score") {
    return (
      <div className="card panel">
        <span className="answer-name">Answer</span>
        <p className="answer">{task.answerA}</p>
        {task.case.phase === "final" && task.case.ruling > 0 && <span className="pill success">Jury score: {task.case.ruling}</span>}
        <div className="scores" role="group" aria-label="Your score" hidden={!voting(task)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={picked === n ? "button choose on" : "button choose"}
              aria-pressed={picked === n}
              disabled={!canPick}
              onClick={() => onPick(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="grid two">
      {[
        ["A", task.answerA, 1],
        ["B", task.answerB, 2],
      ].map(([key, text, vote]) => (
        <div key={key} className={picked === vote ? "card panel picked" : "card panel"}>
          <div className="answer-head">
            <span className="answer-name">Answer {key}</span>
            {picked === vote && <span className="pill solid">Your pick</span>}
            {task.case.phase === "final" && task.case.ruling === vote && <span className="pill success">Jury ruling</span>}
          </div>
          <p className="answer">{text}</p>
          {voting(task) && (
            <button
              type="button"
              className={picked === vote ? "button choose on" : "button choose"}
              aria-pressed={picked === vote}
              disabled={!canPick}
              onClick={() => onPick(Number(vote))}
            >
              Choose {key}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** Runs one wallet action at a time and shows what went wrong. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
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
  const { view, height, appealFee, publicDraw } = data;
  const { task, round } = view;
  const { status, address, call } = useWallet();
  const { busy, error, run } = useAction();
  const phase = task.case.phase;
  const id = String(task.id);

  if (phase === "final") {
    return (
      <Box
        tone="done"
        title={`Settled: ${task.case.ruling ? voteLabel(task.kind, task.case.ruling) : "no majority"}`}
        text={seat ? `Your seat: ${seat.result}, ${signedGnot(seat.delta)}.` : "The ruling and every vote are public."}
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
            ? "You can read every case here. Voting needs the Adena extension in a desktop browser."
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
  const problem = error && (
    <p className="alert loss" role="alert">
      {error}
    </p>
  );
  const wrap = (box: ReactNode) => (
    <>
      {box}
      {problem}
    </>
  );

  if (phase === "open") {
    const open = publicDraw > 0 && height >= publicDraw;
    return wrap(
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
          <button type="button" className="button primary" disabled={busy} onClick={() => run(() => call("Draw", [id, ""]))}>
            Draw the jury
          </button>
        )}
        {advance}
      </Box>,
    );
  }

  if (!round) return null;

  if (phase === "commit" && seat && !seat.committed) {
    const seal = () =>
      run(async () => {
        if (picked === null) return;
        const salt = newSalt();
        const vote: SealedVote = { realm: REALM_PATH, caseId: task.id, round: round.index, address, vote: picked, salt };
        const kept = saveVote(vote);
        // Without the salt the vote can never be opened, so make sure there is a copy.
        if (!kept) downloadVote(vote);
        await call("Commit", [id, await commitHash(picked, salt, address)]);
        onSealed(vote);
      });
    return wrap(
      <>
        <Box
          title="Seal your vote"
          text="Your choice is locked with a secret. Adena asks you to sign once. The secret is saved in this browser so you can reveal later."
        >
          <button type="button" className="button primary" disabled={picked === null || busy} onClick={seal}>
            {busy ? "Waiting for Adena…" : picked === null ? (task.kind === "ab" ? "Pick an answer first" : "Pick a score first") : `Seal vote for ${voteLabel(task.kind, picked)}`}
          </button>
        </Box>
        <p className="alert warning">
          Keep your salt. Without it you cannot reveal, and you lose part of your stake. After sealing, download a backup.
        </p>
      </>,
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

function Backup({ caseId, round, address }: { caseId: number; round: number; address: string }) {
  const vote = loadVotes(caseId, round, address)[0];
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
  const [restored, setRestored] = useState<SealedVote | null>(null);
  const votes = restored ? [restored] : loadVotes(task.id, round, address);
  const vote = votes[0];
  const reveal = () =>
    run(async () => {
      let last: unknown;
      // Usually one entry; more only if sealing was retried.
      for (const v of votes) {
        try {
          await call("Reveal", [String(task.id), String(v.vote), v.salt]);
          return;
        } catch (err) {
          last = err;
          if (!String(err).includes("commitment")) break;
        }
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
        <label className="button primary">
          Load salt backup
          <input type="file" accept="application/json" hidden onChange={(e) => void restore(e.target.files?.[0])} />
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
      <button type="button" className="button primary" disabled={busy} onClick={reveal}>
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
          ? "The AI judge sits on this jury like any other juror, and its vote stays sealed until the count too."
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
      <div className="card table-card">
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
