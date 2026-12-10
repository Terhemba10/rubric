"use client";

import { useEffect, useState } from "react";
import { APPLY_DOMAINS, LIMITS } from "@/lib/applications";
import { domainLabel, type DomainId } from "@/lib/domains";
import { Footer, PageHeader, WalletButton } from "./ui";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";

export async function postApplications(body: object): Promise<Record<string, any>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const res = await fetch("/api/applications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!res.ok) throw new Error(typeof json.error === "string" ? json.error : "Applications are not reachable right now.");
  return json;
}

/** Apply for an expert badge: a few facts and the owner's questions, signed with the wallet. Private. */
export function ApplyPage() {
  const { address, sign } = useWallet();
  const [domain, setDomain] = useState<string>(APPLY_DOMAINS[0]);
  const [questions, setQuestions] = useState<string[] | null>(null);
  const [years, setYears] = useState("0");
  const [link, setLink] = useState("");
  const [summary, setSummary] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();

  useEffect(() => {
    let live = true;
    postApplications({ action: "questions", domain }).then(
      (r) => {
        if (!live) return;
        const q = (r.questions as string[]) ?? [];
        setQuestions(q);
        setAnswers(q.map(() => ""));
        setSent(false);
      },
      () => live && setQuestions(null),
    );
    return () => {
      live = false;
    };
  }, [domain]);

  const submit = () =>
    run(async () => {
      if (!address) throw new Error("Connect Adena first.");
      const form = { domain, years: Number(years), link: link.trim(), summary: summary.trim(), answers: answers.map((a) => a.trim()) };
      const { ticket, message } = await postApplications({ action: "challenge", address, form });
      const proof = await sign(message as string);
      await postApplications({ action: "submit", address, form, ticket, proof });
      setSent(true);
    });

  return (
    <>
      <PageHeader walletBar title="Apply for an expert badge" intro="Tell us about your experience and answer a few questions. A reviewer reads it and may grant the badge." />
      <p className="note" style={{ maxWidth: "none" }}>
        <strong>Private.</strong> What you write is kept only by the Rubric owner and moderators. It is never put on chain, never shown publicly and never sent to any AI. It is deleted
        once a decision is made; only the result and its date are kept. Do not paste documents or anything you are not willing to share, and no files can be uploaded. Use made-up or textbook examples only: no real patients, clients or case files.
      </p>
      {!address ? (
        <div className="card blank"><span className="muted">Connect Adena to apply.</span><WalletButton /></div>
      ) : sent ? (
        <p className="alert" role="status">Received. A reviewer will look at it. If it is approved, the badge appears on your record.</p>
      ) : (
        <section className="card panel" aria-label="Application">
          <label className="field">
            <span className="small strong">Domain</span>
            <select value={domain} onChange={(e) => setDomain(e.target.value)}>
              {APPLY_DOMAINS.map((d) => <option key={d} value={d}>{domainLabel(d as DomainId)}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="small strong">Years of experience</span>
            <input inputMode="numeric" value={years} onChange={(e) => setYears(e.target.value.replace(/\D/g, "").slice(0, 2))} />
          </label>
          <label className="field">
            <span className="small strong">A public link about you (optional, https://)</span>
            <input value={link} maxLength={LIMITS.link} onChange={(e) => setLink(e.target.value)} />
          </label>
          <label className="field">
            <span className="small strong">Summary of your experience ({summary.length}/{LIMITS.summary})</span>
            <textarea rows={5} maxLength={LIMITS.summary} value={summary} onChange={(e) => setSummary(e.target.value)} />
          </label>
          {questions === null ? (
            <span className="muted small">Questions could not be loaded. Applications work on the live site only.</span>
          ) : questions.length === 0 ? (
            <span className="muted small">There are no questions for this domain yet, so it is not open for applications.</span>
          ) : (
            questions.map((q, i) => (
              <label key={i} className="field">
                <span className="small strong">{i + 1}. {q}</span>
                <textarea rows={3} maxLength={LIMITS.answer} value={answers[i] ?? ""} onChange={(e) => setAnswers((a) => a.map((v, k) => (k === i ? e.target.value : v)))} />
              </label>
            ))
          )}
          {error && <p className="alert loss" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="button primary" disabled={busy || !questions || questions.length === 0} onClick={submit}>
              {busy ? "Waiting for Adena…" : "Sign and send application"}
            </button>
          </div>
          <span className="small muted">Signing is free. It is not a transaction and moves nothing.</span>
        </section>
      )}
      <Footer />
    </>
  );
}
