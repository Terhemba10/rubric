"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { getConfig, getRater } from "@/lib/chain/reads";
import { setClientRealm } from "@/lib/chain/realm";
import { sha256hex, newSalt } from "@/lib/client/salt";
import { useQuery } from "@/lib/client/useQuery";
import { ADENA_URL, FAUCET_URL, UGNOT_PER_GNOT } from "@/lib/config";
import { DEMO_TIMERS, PER_DAY, PER_WALLET_MS } from "@/lib/demo";
import { roughly } from "@/lib/format";
import { CaseScreen } from "./case-screen";
import { PostTask } from "./post-form";
import { Footer, PageHeader, WalletButton } from "./ui";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";

type Info = { configured: boolean; live?: boolean; realm?: string; unreadable?: boolean };

async function api(body?: object): Promise<Record<string, any>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const res = await fetch("/api/demo", body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!res.ok) throw new Error(typeof json.error === "string" ? json.error : "The practice realm is not reachable right now.");
  return json;
}

/** Practice: the same rules on a separate realm with shortened timers. Nothing here reaches the main Leaderboard. */
export function DemoPage() {
  const [info, setInfo] = useState<Info | null>(null);
  useEffect(() => {
    let live = true;
    api().then((i) => live && setInfo(i as Info), () => live && setInfo({ configured: false }));
    return () => {
      live = false;
    };
  }, []);

  return (
    <>
      <PageHeader walletBar title="Practice" intro="Try Rubric end to end in about 15 minutes, on a separate practice realm with test GNOT." />
      <p className="note" style={{ maxWidth: "none" }}>
        <strong>Practice only.</strong> This uses a separate practice realm with <strong>shortened timers</strong> (commit {roughly(DEMO_TIMERS.commit)}, reveal {roughly(DEMO_TIMERS.reveal)}, appeal {roughly(DEMO_TIMERS.appeal)}, stake active after {roughly(DEMO_TIMERS.activation)}). Tasks are made up, test raters are bots, and nothing here appears on the main Leaderboard. Test GNOT has no value.
      </p>
      {info === null ? (
        <span className="muted">Loading…</span>
      ) : !info.configured || !info.live || !info.realm ? (
        <div className="card blank muted">
          {info.unreadable
            ? "The Gno.land testnet server is down or re-syncing. Your votes are safe on chain — please try again in a few minutes."
            : "The practice realm is not live yet. Check back soon."}
        </div>
      ) : (
        <Live realm={info.realm} />
      )}
      <Footer />
    </>
  );
}

function Live({ realm }: { realm: string }) {
  // While this page is open every read, call and saved salt goes to the practice realm.
  useLayoutEffect(() => {
    setClientRealm(realm);
    return () => setClientRealm(null);
  }, [realm]);

  const { address, version, sign, call } = useWallet();
  const [caseId, setCaseId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const { busy, error, run } = useAction();
  const query = useQuery(`practice:${realm}:${address}:${version}`, async () => {
    if (!address) return null;
    const [rater, config] = await Promise.all([getRater(address), getConfig()]);
    return { rater, minStake: config.minStake };
  }, 8_000);
  const staked = !!query.data?.rater && query.data.rater.juror.stake >= query.data.minStake;

  // The bots run on a timer and when this page asks (at most every 20 seconds for everyone).
  useEffect(() => {
    if (caseId === null) return;
    const t = setInterval(() => void api({ action: "nudge" }).catch(() => undefined), 30_000);
    return () => clearInterval(t);
  }, [caseId]);

  // Where the visitor's last practice case is, if they already asked.
  useEffect(() => {
    if (!address || caseId !== null) return;
    let live = true;
    api({ action: "mine", address }).then((r) => {
      const c = (r.last as { caseId: number | null } | null)?.caseId;
      if (live && typeof c === "number") setCaseId(c);
    }, () => undefined);
    return () => {
      live = false;
    };
  }, [address, caseId]);

  const stake = () =>
    run(async () => {
      if (!query.data) throw new Error("Wait for the page to finish loading.");
      await call("Register", [name.trim(), await sha256hex(newSalt())], query.data.minStake);
    });

  const ask = () =>
    run(async () => {
      if (!address) throw new Error("Connect Adena first.");
      const { ticket, message } = await api({ action: "challenge", address });
      const proof = await sign(message as string);
      const r = await api({ action: "request", address, ticket, proof });
      if (typeof r.caseId === "number") setCaseId(r.caseId);
    });

  return (
    <>
      <ol className="stack">
        <li className="card panel">
          <span className="strong">1. Get Adena and test GNOT</span>
          <span className="small muted">Install the wallet, switch it to the Onyx testnet, and take test GNOT from the faucet.</span>
          <div className="actions">
            <a className="button" href={ADENA_URL} target="_blank" rel="noreferrer">Install Adena ↗</a>
            <a className="button" href={FAUCET_URL} target="_blank" rel="noreferrer">Get test GNOT ↗</a>
            <WalletButton />
          </div>
        </li>
        <li className="card panel">
          <span className="strong">2. Stake on the practice realm {staked && "✓"}</span>
          <span className="small muted">
            {query.data ? `The minimum stake is ${(query.data.minStake / UGNOT_PER_GNOT).toFixed(2)} GNOT of test GNOT. ` : ""}It becomes active after about {roughly(DEMO_TIMERS.activation)}.
          </span>
          {address && !query.data?.rater && (
            <div className="actions">
              <input aria-label="Display name (optional)" placeholder="Display name (optional)" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} />
              <button type="button" className="button primary" disabled={busy || !query.data} onClick={stake}>{busy ? "Waiting for Adena…" : "Register and stake"}</button>
            </div>
          )}
        </li>
        <li className="card panel">
          <span className="strong">3. Get a practice case</span>
          <span className="small muted">
            A bot posts a made-up task and approves it. You are drawn with the test raters and the AI judge when the pool is small. One case per wallet every {PER_WALLET_MS / 60_000} minutes, {PER_DAY} a day for everyone. Seal and reveal in Adena when it is your turn. The result and reward come in about 15 minutes.
          </span>
          <div className="actions">
            <button type="button" className="button primary" disabled={busy || !staked} onClick={ask}>{busy ? "Waiting for Adena…" : "Give me a practice case"}</button>
          </div>
          {!staked && address && <span className="small muted">Stake first, then wait until it is active.</span>}
        </li>
      </ol>
      {error && <p className="alert loss" role="alert">{error}</p>}
      {caseId !== null && (
        <section className="section" aria-label="Your practice case">
          <h2>Your practice case (practice realm)</h2>
          <CaseScreen id={caseId} />
        </section>
      )}
      <section className="section" aria-label="Try as a customer">
        <h2>Try as a customer</h2>
        <p className="note" style={{ maxWidth: "none" }}>
          Post your own task on the practice realm. Plain-text <strong>general</strong> tasks are approved automatically, on this practice realm only. Other domains wait for a person to review them, so they may not be reviewed. Never put anything private in a task: it is public on chain.
        </p>
        <PostTask />
      </section>
    </>
  );
}
