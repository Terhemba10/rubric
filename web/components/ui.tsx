"use client";

import Link from "next/link";
import { type ReactNode } from "react";
import { FAUCET_URL } from "@/lib/config";
import { shortAddress } from "@/lib/format";
import { useWallet } from "./wallet";
import { WalletBar } from "./wallet-bar";

export type Tone = "accent" | "warning" | "success" | "neutral" | "loss";

export const Pill = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`pill ${tone}`}>{children}</span>
);

export function WalletButton() {
  const { status, address, connect } = useWallet();
  if (status === "checking") return <span className="button disabled">Looking for Adena…</span>;
  if (status === "mobile") return <span className="note">Voting needs the Adena extension in a desktop browser</span>;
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
export function WalletError() {
  const { error } = useWallet();
  return error ? <p className="alert loss" role="alert">{error}</p> : null;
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
    return (
      <div className="card blank" role="alert">
        <span>Could not read the chain: {query.error}</span>
        <button type="button" className="button" onClick={query.reload}>
          Try again
        </button>
      </div>
    );
  }
  return <div className="card blank muted">Reading from Onyx…</div>;
}
