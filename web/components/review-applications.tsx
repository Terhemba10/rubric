"use client";

import { useState } from "react";
import { APPLY_DOMAINS, LIMITS } from "@/lib/applications";
import { domainLabel, type DomainId } from "@/lib/domains";
import { postApplications } from "./apply-page";
import { Footer, PageHeader, WalletButton } from "./ui";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";

type Application = { address: string; domain: string; years: number; link: string; summary: string; answers: string[]; at: number };

/** For the owner and moderators: read applications, grant the badge in Adena, set the questions. */
export function ReviewApplications() {
  const { address, sign, call } = useWallet();
  const [session, setSession] = useState<string | null>(null);
  const [apps, setApps] = useState<Application[]>([]);
  const [reference, setReference] = useState<Record<string, { correct: string; why: string }[]>>({});
  const [domain, setDomain] = useState<string>(APPLY_DOMAINS[0]);
  const [text, setText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  const refresh = async (s: string) => {
    const r = await postApplications({ action: "list", address, session: s });
    setApps((r.applications as Application[]) ?? []);
    setReference((r.reference as typeof reference) ?? {});
  };

  const signIn = () =>
    run(async () => {
      const { ticket, message } = await postApplications({ action: "review-challenge", address });
      const proof = await sign(message as string);
      const { session: s } = await postApplications({ action: "review-connect", address, ticket, proof });
      setSession(s as string);
      await refresh(s as string);
    });

  const approve = (a: Application) =>
    run(async () => {
      // The badge is granted on chain by the signer in Adena; only then is the application deleted.
      await call("GrantBadge", [a.address, a.domain]);
      await postApplications({ action: "decide", address, session, applicant: a.address, domain: a.domain, result: "approved" });
      setNote(`Badge granted. The application from ${a.address.slice(0, 8)}… was deleted.`);
      await refresh(session!);
    });

  const reject = (a: Application) =>
    run(async () => {
      await postApplications({ action: "decide", address, session, applicant: a.address, domain: a.domain, result: "rejected" });
      setNote("Rejected. The application was deleted.");
      await refresh(session!);
    });

  const saveQuestions = () =>
    run(async () => {
      const questions = text.split("\n").map((l) => l.trim()).filter(Boolean);
      await postApplications({ action: "set-questions", address, session, domain, questions });
      setNote(`Saved ${questions.length} questions for ${domainLabel(domain as DomainId)}.`);
    });

  return (
    <>
      <PageHeader walletBar title="Review applications" intro="Owner and moderators only. Applications are private and are deleted after a decision." />
      {!address ? (
        <div className="card blank"><span className="muted">Connect Adena as the owner or a moderator.</span><WalletButton /></div>
      ) : !session ? (
        <div className="card panel">
          <button type="button" className="button primary" disabled={busy} onClick={signIn}>{busy ? "Waiting for Adena…" : "Sign in to review"}</button>
          {error && <p className="alert loss" role="alert">{error}</p>}
        </div>
      ) : (
        <>
          {note && <p className="alert" role="status">{note}</p>}
          {error && <p className="alert loss" role="alert">{error}</p>}
          <section className="section" aria-label="Questions">
            <h2>Questions for a domain</h2>
            <select value={domain} onChange={(e) => setDomain(e.target.value)}>
              {APPLY_DOMAINS.map((d) => <option key={d} value={d}>{domainLabel(d as DomainId)}</option>)}
            </select>
            <textarea rows={6} value={text} placeholder={`One question per line, ${LIMITS.minQuestions} to ${LIMITS.maxQuestions}.`} onChange={(e) => setText(e.target.value)} />
            <div className="actions"><button type="button" className="button" disabled={busy} onClick={saveQuestions}>Save questions</button></div>
          </section>
          <section className="section" aria-label="Pending applications">
            <h2>Pending applications ({apps.length})</h2>
            {apps.length === 0 && <span className="muted">Nothing waiting.</span>}
            {apps.map((a) => (
              <div key={`${a.address}:${a.domain}`} className="card panel">
                <span className="strong">{domainLabel(a.domain as DomainId)} · {a.years} years</span>
                <span className="mono small">{a.address}</span>
                {a.link && <a href={a.link} target="_blank" rel="noreferrer noopener" className="small">{a.link}</a>}
                <p className="answer">{a.summary}</p>
                {a.answers.map((x, i) => (
                  <div key={i}>
                    <p className="small">{i + 1}. {x}</p>
                    {reference[a.domain]?.[i] && <p className="small muted">Key: {reference[a.domain][i].correct}. {reference[a.domain][i].why}</p>}
                  </div>
                ))}
                <div className="actions">
                  <button type="button" className="button primary" disabled={busy} onClick={() => approve(a)}>Approve and grant badge</button>
                  <button type="button" className="button" disabled={busy} onClick={() => reject(a)}>Reject</button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
      <Footer />
    </>
  );
}
