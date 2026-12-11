"use client";

import { isWalletStateText } from "@/lib/wallet-errors";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { FAUCET_URL } from "@/lib/config";
import { shortAddress } from "@/lib/format";
import { useWallet } from "./wallet";
import { WalletBar } from "./wallet-bar";
import { useChainDown } from "./chain-banner";

export type Tone = "accent" | "warning" | "success" | "neutral" | "loss";

export const Pill = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`pill ${tone}`}>{children}</span>
);

export function WalletButton() {
  const { status, address, connect } = useWallet();
  if (status === "checking") return <span className="button disabled">Looking for Adena…</span>;
  if (status === "mobile") return <span className="note">Voting needs desktop Chrome with Adena.</span>;
  if (status === "missing") {
    return (
      <a className="button primary" href="https://adena.app" target="_blank" rel="noreferrer">
        Install Adena wallet ↗
      </a>
    );
  }
  if (status === "connected" && address) {
    return (
      <Link className="button primary mono" href="/me">
        {shortAddress(address)}
      </Link>
    );
  }
  return (
    <button type="button" className="button primary" onClick={() => void connect()}>
      Connect Adena wallet
    </button>
  );
}

/** The wallet's last error (wrong network, declined connect), for pages that have no PageHeader. */
/** An error under an action. A locked wallet, wrong network or missing connection gets a Retry button. */
export function ErrorAlert({ error, onRetry }: { error: string | null; onRetry?: () => void }) {
  const { connect } = useWallet();
  if (!error) return null;
  const retry = isWalletStateText(error) ? (onRetry ?? (() => void connect())) : null;
  return (
    <p className="alert loss" role="alert">
      {error}
      {retry && (
        <>
          {" "}
          <button type="button" className="button" onClick={retry}>
            Retry
          </button>
        </>
      )}
    </p>
  );
}

export function WalletError() {
  const { error } = useWallet();
  return <ErrorAlert error={error} />;
}

export function PageHeader({ title, intro, eyebrow, walletBar }: { title: string; intro?: ReactNode; eyebrow?: ReactNode; walletBar?: boolean }) {
  const { error } = useWallet();
  return (
    <>
      <header className="page-header">
        <div className="stack tight">
          {eyebrow}
          <h1>{title}</h1>
          {intro && <p className="muted">{intro}</p>}
        </div>
        <div className="actions">
          <a className="button" href={FAUCET_URL} target="_blank" rel="noreferrer">
            Get test GNOT ↗
          </a>
          <WalletButton />
        </div>
      </header>
      {error && <p className="alert loss" role="alert">{error}</p>}
      {walletBar && <WalletBar />}
    </>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <span>Rules are public source code on Gno.land. Anyone can read how scores are counted.</span>
      <Link href="/how-it-works#limits">Read what Rubric can and can’t protect against</Link>
      <Link href="/testers">Testing Rubric? Start here</Link>
    </footer>
  );
}

/** Shows loading, failure or an empty message, otherwise the content. */
export function Loadable<T>({
  query,
  empty,
  isEmpty,
  children,
}: {
  query: { data: T | undefined; error: string | null; reload: () => void };
  empty?: ReactNode;
  isEmpty?: (data: T) => boolean;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) {
    if (isEmpty?.(query.data)) return <div className="card blank">{empty}</div>;
    return <>{children(query.data)}</>;
  }
  if (query.error) {
    return <ReadFailed error={query.error} reload={query.reload} />;
  }
  return <Waiting />;
}

function ReadFailed({ error, reload }: { error: string; reload: () => void }) {
  const down = useChainDown();
  return (
    <div className="card blank" role="alert">
      <span>{down ? OUTAGE_TEXT : `Could not read the chain: ${error}`}</span>
      <button type="button" className="button" onClick={reload}>
        Try again
      </button>
    </div>
  );
}

export const OUTAGE_TEXT = "The Gno.land test network is not answering right now. Nothing is lost; this page will load by itself when it is back.";
export const OUTAGE_AFTER_MS = 15_000;

/** "Reading from Onyx…", and after 15 seconds the plain outage message. The page keeps retrying meanwhile. */
function Waiting() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), OUTAGE_AFTER_MS);
    return () => clearTimeout(t);
  }, []);
  return late ? (
    <div className="card blank" role="status">
      <span>{OUTAGE_TEXT}</span>
    </div>
  ) : (
    <div className="card blank muted">Reading from Onyx…</div>
  );
}
