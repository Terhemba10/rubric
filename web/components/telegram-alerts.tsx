"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@/components/wallet";
import { BOT_USERNAME } from "@/lib/config";

type Answer = { sent?: boolean; error?: string; ticket?: string; message?: string; session?: string; linked?: boolean; link?: string };

const keyFor = (address: string) => `rubric:alerts:${address}`;

async function post(body: object): Promise<Answer> {
  const response = await fetch("/api/alerts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const answer = (await response.json().catch(() => ({}))) as Answer;
  if (!response.ok) throw new Error(answer.error ?? "Alerts are not reachable right now.");
  return answer;
}

/** Opt-in Telegram alerts. The wallet proves itself by signing one free message. */
export function TelegramAlerts({ address }: { address: string }) {
  const { sign } = useWallet();
  const [session, setSession] = useState<string | null>(null);
  const [linked, setLinked] = useState<boolean | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // false when this copy of the site has no alert settings (a test copy): the button is hidden.
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/alerts", { cache: "no-store" })
      .then((r) => live && setAvailable(r.status !== 503))
      .catch(() => live && setAvailable(true));
    return () => {
      live = false;
    };
  }, []);

  const remember = (value: string | null) => {
    setSession(value);
    try {
      if (value) localStorage.setItem(keyFor(address), value);
      else localStorage.removeItem(keyFor(address));
    } catch {
      // storage is optional
    }
  };

  const refresh = useCallback(
    async (token: string) => {
      try {
        const answer = await post({ action: "status", address, session: token });
        setSession(token);
        setLinked(answer.linked ?? false);
      } catch {
        setSession(null); // expired or not valid: ask for a new signature when needed
        setLinked(null);
      }
    },
    [address],
  );

  useEffect(() => {
    let token: string | null = null;
    try {
      token = localStorage.getItem(keyFor(address));
    } catch {
      // storage is optional
    }
    if (!token) return;
    const found = token;
    const timer = setTimeout(() => void refresh(found), 0);
    return () => clearTimeout(timer);
  }, [address, refresh]);

  // After the link is opened, wait for the bot to confirm it. The link is good for 10 minutes, so stop then.
  useEffect(() => {
    if (!link || !session || linked) return;
    let polls = 0;
    const timer = setInterval(() => {
      if (++polls > 150) clearInterval(timer);
      else void refresh(session);
    }, 4000);
    return () => clearInterval(timer);
  }, [link, session, linked, refresh]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const connect = () =>
    run(async () => {
      const { ticket, message } = await post({ action: "challenge", address });
      if (!ticket || !message) throw new Error("Alerts are not reachable right now.");
      const proof = await sign(message);
      const done = await post({ action: "connect", address, ticket, proof });
      remember(done.session ?? null);
      setLinked(done.linked ?? false);
      setLink(done.link ?? null);
    });

  const test = () =>
    run(async () => {
      if (!session) throw new Error("Sign in again to manage alerts.");
      await post({ action: "test", address, session });
      setNote("Test alert sent. Look in your Telegram chat.");
    });

  const disconnect = () =>
    run(async () => {
      if (!session) throw new Error("Sign in again to manage alerts.");
      await post({ action: "disconnect", address, session });
      setLinked(false);
      setLink(null);
    });

  if (available === false) {
    return (
      <section aria-label="Telegram alerts" className="section">
        <h2>Get alerts on your phone — optional</h2>
        <div className="card panel">
          <span className="small muted">Telegram alerts work on the live site. On this test copy, check Open cases instead.</span>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Telegram alerts" className="section">
      <h2>Get alerts on your phone — optional</h2>
      <div className="card panel">
        <span className="small muted">
          Get a message when you are drawn, when reveal opens, 30 minutes before the reveal ends (a juror who never reveals
          loses 20% of the locked stake), and when a case settles. Rubric works fully without it: open cases and My record show when you have been drawn. Your Telegram chat is kept off chain, linked to
          this wallet, and deleted when you disconnect or send /stop to the bot.
        </span>
        {linked ? (
          <div className="actions">
            <span className="alert success">Connected. Alerts for this wallet go to your Telegram chat.</span>
            <button type="button" className="button" disabled={busy || !session} onClick={test}>
              Send me a test alert
            </button>
            <button type="button" className="button" disabled={busy} onClick={disconnect}>
              {busy ? "Working…" : "Disconnect"}
            </button>
          </div>
        ) : link ? (
          <div className="actions">
            <a className="button primary" href={link} target="_blank" rel="noreferrer">
              Open @{BOT_USERNAME} and press Start ↗
            </a>
            <span className="small muted">The link works once, for 10 minutes. This page updates when the bot has linked you.</span>
          </div>
        ) : (
          <div className="actions">
            <button type="button" className="button primary" disabled={busy} onClick={connect}>
              {busy ? "Waiting for Adena…" : "Connect Telegram"}
            </button>
            <span className="small muted">Adena asks you to sign one free message to show this wallet is yours.</span>
          </div>
        )}
        {note && <p className="alert success" role="status">{note}</p>}
        {error && (
          <p className="alert loss" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
