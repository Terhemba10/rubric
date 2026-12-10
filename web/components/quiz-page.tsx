"use client";

import Link from "next/link";
import { useState } from "react";
import { getDomainSettings, getHeight, getQuizFor, getQuizStatus, getRater } from "@/lib/chain/reads";
import type { QuizQuestion } from "@/lib/chain/types";
import { useRealmFeatures } from "@/lib/client/features";
import { useQuery } from "@/lib/client/useQuery";
import { DOMAINS, domainLabel, type DomainId } from "@/lib/domains";
import { MOBILE_NOTE, QUIZ_PASS, QUIZ_PAUSED_TEXT, QUIZ_SIZE, quizOpen, quizOptions, quizWait, submitQuizArgs } from "@/lib/front-door";
import { roughly } from "@/lib/format";
import { Footer, Loadable, PageHeader, WalletButton } from "./ui";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";

/** The expert quiz: ten questions, eight right earns a provisional badge. The number right is never shown. */
export function QuizPage() {
  const { domainTracks } = useRealmFeatures();
  const { address, call, status, version } = useWallet();
  const [domain, setDomain] = useState<DomainId>("education");
  const [picked, setPicked] = useState<(number | null)[]>(Array(QUIZ_SIZE).fill(null));
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<"passed" | "failed" | null>(null);
  const { busy, error, run } = useAction();

  const info = useQuery(`quiz:${address}:${domain}:${result}`, async () => {
    if (!address || !quizOpen(domain)) return null;
    const [rater, status, height, settings] = await Promise.all([getRater(address), getQuizStatus(address, domain), getHeight(), getDomainSettings().catch(() => [])]);
    const questions = started && status.passed === false ? await getQuizFor(address, domain) : [];
    return { rater, status, height, questions, expertOnly: settings.find((s) => s.name === domain)?.expertOnly ?? false };
  }, 12_000, version);

  const pick = (i: number, option: number) => setPicked((p) => p.map((v, k) => (k === i ? option : v)));
  const reset = (d: DomainId) => {
    setDomain(d);
    setStarted(false);
    setResult(null);
    setPicked(Array(QUIZ_SIZE).fill(null));
  };

  return (
    <>
      <PageHeader title="Expert quiz" intro={`Answer ${QUIZ_SIZE} questions. ${QUIZ_PASS} right earns a provisional expert badge for the domain.`} />
      <p className="note" style={{ maxWidth: "none" }}>
        The number you got right is never shown. A badge from the quiz is provisional until you have 5 counted votes at 80% agreement, and any badge is withdrawn
        if your last 10 counted votes fall below 60% agreement. After 3 failed attempts the domain is locked for about 7 days, with 1500 blocks between attempts.
      </p>
      <p className="alert warning" role="note">
        {QUIZ_PAUSED_TEXT} For medical, legal, finance and coding, <Link href="/apply">apply as an expert</Link> instead: a moderator reads your application.
      </p>
      {domainTracks === false ? (
        <div className="card blank muted">The quiz is not available on this realm yet.</div>
      ) : !address ? (
        <div className="card blank">
          <span className="muted">{status === "mobile" ? MOBILE_NOTE : "Connect Adena to take the quiz."}</span>
          {status !== "mobile" && <WalletButton />}
        </div>
      ) : (
        <>
          <label className="field">
            <span className="small strong">Domain</span>
            <select value={domain} onChange={(e) => reset(e.target.value as DomainId)}>
              {DOMAINS.filter((d) => d.id !== "general").map((d) => (
                <option key={d.id} value={d.id} disabled={!quizOpen(d.id)}>{d.label}{quizOpen(d.id) ? "" : " (paused, apply instead)"}</option>
              ))}
            </select>
          </label>
          <Loadable query={info} isEmpty={(d) => d === null} empty={null}>
            {(d) => {
              if (d === null) return null;
              const wait = quizWait(d.status, d.height);
              return (
                <section className="section" aria-label="Quiz">
                  {!d.rater ? (
                    <div className="card blank"><span className="muted">Register as a rater first. <Link href="/me">Register and stake</Link></span></div>
                  ) : d.status.passed ? (
                    <div className="card panel">You hold the {domainLabel(domain)} expert badge. <Link href="/me">See your record</Link></div>
                  ) : wait.locked ? (
                    <div className="card panel">Too many failed attempts: this domain is locked for about {roughly(wait.blocks)}.</div>
                  ) : wait.blocks > 0 ? (
                    <div className="card panel">Next attempt in about {roughly(wait.blocks)}. Failed attempts so far: {d.status.fails}.</div>
                  ) : !started ? (
                    <div className="card panel">
                      <span className="small muted">Failed attempts so far: {d.status.fails} of 3.</span>
                      <div className="actions"><button type="button" className="button primary" onClick={() => setStarted(true)}>Start the {domainLabel(domain)} quiz</button></div>
                    </div>
                  ) : d.questions.length === 0 ? (
                    <div className="card blank muted">There is no quiz for this domain yet.</div>
                  ) : (
                    <Questions questions={d.questions} picked={picked} onPick={pick} />
                  )}
                  {started && d.questions.length > 0 && (
                    <div className="actions">
                      <button
                        type="button"
                        className="button primary"
                        disabled={busy || !quizOpen(domain) || picked.some((v) => v === null)}
                        onClick={() => run(async () => {
                          await call("SubmitQuiz", submitQuizArgs(domain, picked));
                          // The wallet reply carries no return value: the chain says whether the badge is now held.
                          const after = await getQuizStatus(address, domain);
                          setResult(after.passed ? "passed" : "failed");
                          setStarted(false);
                          setPicked(Array(QUIZ_SIZE).fill(null));
                        })}
                      >
                        {busy ? "Waiting for Adena…" : "Submit answers"}
                      </button>
                    </div>
                  )}
                  {result === "passed" && <p className="alert" role="status">Passed. You now hold a provisional {domainLabel(domain)} expert badge.</p>}
                  {result === "failed" && <p className="alert loss" role="status">Not passed this time. The number right is not shown.</p>}
                  {error && <p className="alert loss" role="alert">{error}</p>}
                </section>
              );
            }}
          </Loadable>
        </>
      )}
      <Footer />
    </>
  );
}

function Questions({ questions, picked, onPick }: { questions: QuizQuestion[]; picked: (number | null)[]; onPick: (i: number, option: number) => void }) {
  return (
    <ol className="stack">
      {questions.map((q, i) => (
        <li key={q.id} className="card panel">
          <span className="strong">{q.text}</span>
          <div className="stack tight" role="radiogroup" aria-label={`Question ${i + 1}`}>
            {quizOptions(q.options).map((o, k) => (
              <label key={k} className="small" style={{ display: "flex", gap: 8 }}>
                <input type="radio" name={`q${q.id}`} checked={picked[i] === k} onChange={() => onPick(i, k)} />
                <span>{o}</span>
              </label>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}
