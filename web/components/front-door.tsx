"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { getBadgeView, getConfig, getDomainSettings, getRater } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { ADENA_URL, FAUCET_URL } from "@/lib/config";
import { gnot } from "@/lib/format";
import { walletProgress } from "@/lib/front-door";
import { AreaPicker } from "./areas";
import { WalletProgress } from "./wallet-progress";
import { WalletButton } from "./ui";
import { useWallet } from "./wallet";

type Track = "request" | "rate";

function Step({ n, done, title, children }: { n: number; done?: boolean; title: string; children?: ReactNode }) {
  return (
    <li className="front-step">
      <span className={done ? "front-num done" : "front-num"} aria-hidden="true">{done ? "✓" : n}</span>
      <div className="stack tight">
        <span className="strong">{title}{done ? <span className="sr-only"> (done)</span> : null}</span>
        {children}
      </div>
    </li>
  );
}

function ConnectStep({ n, address }: { n: number; address: string | null }) {
  return (
    <Step n={n} done={!!address} title="Connect your wallet">
      <span className="small muted">
        You need the <a href={ADENA_URL} target="_blank" rel="noreferrer">Adena wallet ↗</a> on the Onyx testnet and some test GNOT from the{" "}
        <a href={FAUCET_URL} target="_blank" rel="noreferrer">faucet ↗</a>. Test GNOT has no value.
      </span>
      {!address && <WalletButton />}
    </Step>
  );
}

/** "What do you want to do?" The two ways in, each a short guided path that links to the pages that do the work. */
export function FrontDoor() {
  const { address, version } = useWallet();
  const [track, setTrack] = useState<Track | null>(null);
  const me = useQuery(`front:${address}:${version}`, async () => {
    const [rater, config, settings] = await Promise.all([address ? getRater(address) : null, getConfig(), getDomainSettings().catch(() => undefined)]);
    const held = new Set(address ? (await getBadgeView(address)).badges.map((b) => b.domain) : []);
    return { rater, config, settings, held };
  });
  const rater = me.data?.rater ?? null;
  const done = walletProgress(address, rater);
  const minStake = me.data ? gnot(me.data.config.minStake) : "the minimum";

  return (
    <section aria-label="What do you want to do?" className="section front-door">
      <h2>What do you want to do?</h2>
      <p className="small muted">Testing Rubric for the first time? <Link href="/testers">Start with the testers guide</Link>.</p>
      <div className="grid two">
        <button type="button" className={track === "request" ? "card choice on" : "card choice"} aria-pressed={track === "request"} onClick={() => setTrack(track === "request" ? null : "request")}>
          <span className="strong">Get my AI checked</span>
          <span className="small muted">Post a task, pay a reward, and a staked jury says which AI answer is better.</span>
        </button>
        <button type="button" className={track === "rate" ? "card choice on" : "card choice"} aria-pressed={track === "rate"} onClick={() => setTrack(track === "rate" ? null : "rate")}>
          <span className="strong">Earn GNOT by checking AI</span>
          <span className="small muted">Stake, get drawn onto juries, and earn when you vote with the final ruling.</span>
        </button>
      </div>

      {track === "request" && (
        <div className="card panel" aria-label="Get my AI checked">
          <ol className="front-steps">
            <ConnectStep n={1} address={address} />
            <Step n={2} title="Post a task">
              <span className="small muted">
                Choose the type, the domain and how many minutes one juror needs, then the reward. You see what jurors earn per hour and the full
                total before Adena asks you to approve.
              </span>
              <Link className="button small-button" href="/post">Post a task</Link>
            </Step>
            <Step n={3} title="Follow it">
              <span className="small muted">Pending review, approved, jury drawn, verdict. Each step is shown on one page.</span>
              <Link className="button small-button" href="/requests">My requests</Link>
            </Step>
          </ol>
        </div>
      )}

      {track === "rate" && (
        <div className="card panel" aria-label="Earn GNOT by checking AI">
          <ol className="front-steps">
            <ConnectStep n={1} address={address} />
            <Step n={2} title="Choose your areas">
              {address ? (
                <AreaPicker address={address} settings={me.data?.settings} held={me.data?.held ?? new Set()} rater={rater} />
              ) : (
                <span className="small muted">Connect first. General needs no CV, so you can start there.</span>
              )}
            </Step>
            <Step n={3} done={done >= 2} title={`Stake (at least ${minStake})`}>
              <span className="small muted">Your stake is what a wrong vote can lose. It starts counting after a short activation delay.</span>
              <Link className="button small-button" href="/me">Register and stake</Link>
            </Step>
            <Step n={4} title="Look at the jobs board">
              <span className="small muted">See what is open, what it pays per hour and whether a badge is needed. Jurors are drawn at random: you can’t pick a specific job.</span>
              <Link className="button small-button" href="/jobs">Jobs board</Link>
            </Step>
            <Step n={5} title="Turn on alerts">
              <span className="small muted">Get a Telegram message when you are drawn or when a vote is due.</span>
              <Link href="/me">Set up alerts on My record</Link>
            </Step>
            <Step n={6} done={done >= 4} title="Vote, then reveal">
              <span className="small muted">Seal your vote in the commit phase, reveal it later. Missing the reveal costs part of your stake.</span>
              <Link href="/cases">Open cases</Link>
            </Step>
            <Step n={7} done={done >= 5} title="Get paid when it settles">
              <span className="small muted">Jurors who voted with the final ruling share the reward.</span>
            </Step>
            <Step n={8} title="Why did I win or lose?">
              <span className="small muted">Every settled case page explains your result in plain words.</span>
            </Step>
          </ol>
        </div>
      )}

      {address && (
        <div className="stack tight">
          <span className="label">Your progress</span>
          <WalletProgress address={address} rater={rater} />
        </div>
      )}
    </section>
  );
}
