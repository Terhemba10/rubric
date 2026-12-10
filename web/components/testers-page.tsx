"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ADENA_URL, FAUCET_URL } from "@/lib/config";
import { Footer, PageHeader } from "./ui";

export const FEEDBACK_URL = "https://github.com/Terhemba10/rubric/issues/new?template=tester-feedback.yml";
const GUIDE_URL = "https://github.com/Terhemba10/rubric/blob/main/docs/TESTERS.md";

/** The page a new tester is sent to. Keep it consistent with docs/TESTERS.md. */
export function TestersPage() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/stats").then((r) => (r.ok ? r.json() : null)).then(
      (j: { testers?: number } | null) => live && typeof j?.testers === "number" && setCount(j.testers),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  return (
    <>
      <PageHeader title="Testers" intro="Thank you for trying Rubric. It takes about 10 minutes, then a little waiting." />
      <p className="note" style={{ maxWidth: "none" }}>
        <strong>What Rubric is.</strong> You check AI answers, a staked jury votes, and people who agree with the jury earn GNOT. It runs on a test network, so the money is free test money with no real value.
      </p>
      {count !== null && <p className="strong" aria-live="polite">{count} real {count === 1 ? "tester" : "testers"} so far</p>}
      <ul className="stack small">
        <li>Testnet only (Gno.land Onyx), <strong>test GNOT only</strong>. The code is unaudited.</li>
        <li><strong>Desktop Chrome with the Adena wallet</strong> only for now. Phones can look but cannot vote.</li>
        <li>Real people&apos;s votes count: if you are drawn, your vote helps decide a test case.</li>
        <li>Jurors named &quot;Test rater N&quot; are wallets run by the builder from scripts, to fill juries. The AI judge is Google Gemini.</li>
        <li>The public chain server is sometimes slow. If a banner appears, wait and reload: your votes are safe on chain.</li>
      </ul>

      <section className="section" aria-label="Step by step">
        <h2>Step by step</h2>
        <ol className="stack">
          <li className="card panel">
            <span className="strong">1. Install Adena and create a wallet</span>
            <span className="small muted">Desktop Chrome only. Then put the wallet on the Onyx testnet:</span>
            <ul className="small">
              <li>Open the <strong>Change Network</strong> page in Adena (Sidebar Menu, then Settings).</li>
              <li>Turn on the <strong>Testnet Mode</strong> toggle (&ldquo;Enable to show testnet networks&rdquo;). Testnet networks are hidden until you do.</li>
              <li>In the Gno.land group, choose <strong>Onyx</strong> (chain ID <span className="mono">onyx-1</span>). It should be built in.</li>
              <li>If you do not see Onyx, with Testnet Mode on click the <strong>+</strong> button next to the Gno.land group. On the <strong>Add Custom Network</strong> page enter Network Name <span className="mono">Onyx</span>, RPC URL <span className="mono">https://rpc.onyx.testnets.gno.land:443</span> and Chain ID <span className="mono">onyx-1</span>, then click <strong>Save</strong>. The Indexer URL can stay empty. The explorer is <span className="mono">https://onyx.testnets.gno.land</span>.</li>
              <li>Only add networks from sources you trust.</li>
            </ul>
            <div className="actions"><a className="button" href={ADENA_URL} target="_blank" rel="noreferrer">Install Adena ↗</a></div>
          </li>
          <li className="card panel">
            <span className="strong">2. Get test GNOT</span>
            <div className="actions"><a className="button" href={FAUCET_URL} target="_blank" rel="noreferrer">faucet.gno.land ↗</a></div>
          </li>
          <li className="card panel">
            <span className="strong">3. Open Rubric and choose “Earn GNOT by checking AI”</span>
            <div className="actions"><Link className="button" href="/">Open the front door</Link></div>
          </li>
          <li className="card panel">
            <span className="strong">4. Register and stake 2 GNOT</span>
            <span className="small muted">The minimum is 1 GNOT; 2 leaves room for fees. Pick your areas.</span>
          </li>
          <li className="card panel">
            <span className="strong">5. Wait about 10 minutes</span>
            <span className="small muted">Your stake counts in draws only after that.</span>
          </li>
          <li className="card panel">
            <span className="strong">6. Check whether you were drawn</span>
            <span className="small muted">Look at <Link href="/cases">Open cases</Link> and <Link href="/me">My record</Link> for “You&apos;ve been drawn”. Jurors are drawn at random when the drawer runs, so it can take a while and a draw is not guaranteed.</span>
          </li>
          <li className="card panel">
            <span className="strong">7. Open the case and pick an answer, then Seal</span>
            <span className="small muted"><strong>A salt file downloads before Adena opens: keep it.</strong> Without it you cannot reveal, and you lose part of your stake.</span>
          </li>
          <li className="card panel">
            <span className="strong">8. Reveal when the reveal phase opens</span>
            <span className="small muted">After the commit phase ends. The page tells you the time.</span>
          </li>
          <li className="card panel">
            <span className="strong">9. See your result in “Why did I win or lose?”</span>
            <span className="small muted">When the case settles, open it. Your record is on My record and the <Link href="/leaderboard">Leaderboard</Link>.</span>
          </li>
        </ol>
      </section>

      <section className="section" aria-label="Optional extras">
        <h2>Optional extras</h2>
        <ul className="stack small">
          <li><Link href="/apply">Apply as an expert</Link>: for medical, legal, finance or coding, a moderator reads your application and can grant the badge. (The quiz is paused for those domains.) Expert cases seat only badge holders.</li>
          <li>Telegram alerts on <Link href="/me">My record</Link> (&ldquo;Get alerts on your phone — optional&rdquo;). Everything works without it.</li>
          <li>Post your own task with “Get my AI checked”. A moderator approves it first. Use made-up or textbook examples only.</li>
          <li><Link href="/demo">Practice</Link>: shortened timers on a separate realm, kept off the leaderboard (when it is live).</li>
        </ul>
      </section>

      <section className="section" aria-label="Feedback">
        <h2>Tell us how it went</h2>
        <div className="actions">
          <a className="button primary" href={FEEDBACK_URL} target="_blank" rel="noreferrer">Open the Tester feedback form ↗</a>
          <a className="button" href={GUIDE_URL} target="_blank" rel="noreferrer">Tester guide on GitHub ↗</a>
        </div>
        <span className="small muted">No GitHub account? Just reply to the person who sent you this. Please do not include seed phrases or private keys.</span>
      </section>
      <Footer />
    </>
  );
}
