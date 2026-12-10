"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Record } from "@/components/record";
import { TelegramAlerts } from "@/components/telegram-alerts";
import { MOBILE_NOTE } from "@/lib/front-door";
import { DrawnBanner } from "@/components/drawn-banner";
import { Footer, Loadable, PageHeader, WalletButton } from "@/components/ui";
import { useWallet } from "@/components/wallet";
import { getBalance, getConfig, getHeight, getRater } from "@/lib/chain/reads";
import type { JuryConfig, RaterInfo } from "@/lib/chain/types";
import { newSalt, sha256hex } from "@/lib/client/salt";
import { useQuery } from "@/lib/client/useQuery";
import { FAUCET_URL, UGNOT_PER_GNOT } from "@/lib/config";
import { gnot, roughly } from "@/lib/format";

// Registering also pays a storage deposit (about 1.1 GNOT, docs/gas.md) and gas.
const REGISTER_EXTRA = 1_500_000;
const NAME = /^$|^[A-Za-z0-9_.-]$|^[A-Za-z0-9_.-][A-Za-z0-9 _.-]{0,22}[A-Za-z0-9_.-]$/;

const toUgnot = (text: string) => Math.round(Number(text) * UGNOT_PER_GNOT);

export default function MyRecord() {
  const { status, address, version } = useWallet();
  const query = useQuery(`mine:${address}`, async () => {
    if (!address) return null;
    const [rater, balance, config, height] = await Promise.all([getRater(address), getBalance(address), getConfig(), getHeight()]);
    return { rater, balance, config, height };
  }, 12_000, version);
  return (
    <>
      <PageHeader walletBar title="My record" intro="Your stake and your results, read from the chain." />
      <DrawnBanner />
      {!address ? (
        <div className="card blank">
          <span className="muted">
            {status === "mobile"
              ? `${MOBILE_NOTE} You can still read everything here.`
              : "Connect Adena to register or to see your record."}
          </span>
          {status !== "mobile" && <WalletButton />}
        </div>
      ) : (
        <Loadable query={query}>
          {(data) =>
            data === null ? null : data.rater ? (
              <>
                <Stake rater={data.rater} balance={data.balance} config={data.config} height={data.height} />
                <TelegramAlerts key={address} address={address} />
                <Record rater={data.rater} />
              </>
            ) : (
              <Join balance={data.balance} config={data.config} />
            )
          }
        </Loadable>
      )}
      <Footer />
    </>
  );
}

function useSubmit() {
  const { call } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (func: string, args: string[], send = 0) => {
    setBusy(true);
    setError(null);
    try {
      await call(func, args, send);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, submit };
}

function Join({ balance, config }: { balance: number; config: JuryConfig }) {
  const { busy, error, setError, submit } = useSubmit();
  const [name, setName] = useState("");
  const [stake, setStake] = useState("1");
  const needed = (toUgnot(stake) || 0) + REGISTER_EXTRA;
  const register = async (e: FormEvent) => {
    e.preventDefault();
    if (!NAME.test(name)) return setError("Use up to 24 letters, digits, spaces, '_', '-' or '.'.");
    const amount = toUgnot(stake);
    if (!Number.isFinite(amount) || amount < config.minStake) return setError(`Stake at least ${gnot(config.minStake)}.`);
    // The chain keeps only the hash; it feeds the pool that draws juries.
    await submit("Register", [name, await sha256hex(newSalt())], amount);
  };
  return (
    <section aria-label="Become a rater" className="section">
      <h2>Become a rater</h2>
      <div className="grid three">
        <div className="card step">
          <span className="mono step-number">01</span>
          <span className="step-title">Get test GNOT</span>
          <span className="small muted">
            Your balance: <span className="mono">{gnot(balance)}</span>. Copy your address into the Onyx faucet.
          </span>
          <a className="button" href={FAUCET_URL} target="_blank" rel="noreferrer">
            Open the faucet ↗
          </a>
        </div>
        <div className="card step">
          <span className="mono step-number">02</span>
          <span className="step-title">Register and stake</span>
          <form className="stack" onSubmit={register}>
            <label className="field">
              <span className="small muted">Display name (optional)</span>
              <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="field">
              <span className="small muted">Stake in GNOT (minimum {config.minStake / UGNOT_PER_GNOT})</span>
              <input className="mono" inputMode="decimal" value={stake} onChange={(e) => setStake(e.target.value)} />
            </label>
            <button type="submit" className="button primary" disabled={busy || balance < needed}>
              {busy ? "Waiting for Adena…" : "Register"}
            </button>
            {balance < needed && (
              <span className="small muted">
                You need about {gnot(needed)}: your stake, a storage deposit of about 1.1 GNOT and gas.
              </span>
            )}
          </form>
        </div>
        <div className="card step">
          <span className="mono step-number">03</span>
          <span className="step-title">Take your first case</span>
          <span className="small muted">
            New stake counts in jury draws after about {roughly(config.activationBlocks)}. Then watch{" "}
            <Link href="/cases">Open cases</Link>: a case you are drawn for shows a Vote button.
          </span>
        </div>
      </div>
      {error && (
        <p className="alert loss" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function Stake({ rater, balance, config, height }: { rater: RaterInfo; balance: number; config: JuryConfig; height: number }) {
  const { busy, error, setError, submit } = useSubmit();
  const [amount, setAmount] = useState("1");
  const j = rater.juror;
  const value = () => {
    const n = toUgnot(amount);
    if (!Number.isSafeInteger(n) || n <= 0) {
      setError("Enter an amount in GNOT.");
      return null;
    }
    return n;
  };
  const ready = j.withdrawing > 0 && height >= j.withdrawAt;
  return (
    <section aria-label="Your stake" className="section">
      <h2>Your stake</h2>
      <div className="card panel">
        <div className="facts">
          <div className="stack tight">
            <span className="label">Staked</span>
            <span className="mono big">{gnot(j.stake)}</span>
          </div>
          <div className="stack tight">
            <span className="label">Locked on cases</span>
            <span className="mono big">{gnot(j.locked)}</span>
          </div>
          <div className="stack tight">
            <span className="label">In your wallet</span>
            <span className="mono big">{gnot(balance)}</span>
          </div>
        </div>
        {j.pending > 0 && (
          <span className="alert warning">
            {gnot(j.pending)} starts counting in draws in about {roughly(j.pendingAt - height)}.
          </span>
        )}
        {j.withdrawing > 0 && (
          <span className="alert warning">
            Withdrawal of {gnot(j.withdrawing)} {ready ? "can be taken now." : `can be taken in about ${roughly(j.withdrawAt - height)}.`}
          </span>
        )}
        <div className="actions">
          <label className="field">
            <span className="small muted">Amount in GNOT</span>
            <input className="mono" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <button type="button" className="button" disabled={busy} onClick={() => { const n = value(); if (n) void submit("AddStake", [], n); }}>
            Add stake
          </button>
          {j.withdrawing === 0 ? (
            <button type="button" className="button" disabled={busy} onClick={() => { const n = value(); if (n) void submit("RequestWithdraw", [String(n)]); }}>
              Request withdrawal
            </button>
          ) : (
            <>
              <button type="button" className="button primary" disabled={busy || !ready} onClick={() => void submit("Withdraw", [String(j.withdrawing)])}>
                Withdraw
              </button>
              <button type="button" className="button" disabled={busy} onClick={() => void submit("CancelWithdraw", [])}>
                Cancel request
              </button>
            </>
          )}
        </div>
        <span className="small muted">
          Withdrawing takes two steps about {roughly(config.activationBlocks)} apart, so nobody can pull stake just before a draw.
          What stays must be zero or at least {gnot(config.minStake)}.
        </span>
      </div>
      {error && (
        <p className="alert loss" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
