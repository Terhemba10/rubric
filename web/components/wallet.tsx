"use client";

// The Adena browser extension signs every write. The app never sees a key.
import { describeAdena, describeThrown, WRONG_NETWORK_TEXT } from "@/lib/wallet-errors";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { pool } from "@/lib/chain/reads";
import { currentRealm } from "@/lib/chain/realm";
import { assertCaller } from "@/lib/client/caller";
import { CHAIN_ID, CHAIN_NAME, RPC_URL } from "@/lib/config";

type AdenaReply = { status: "success" | "failure"; type: string; code?: number; message: string; data?: Record<string, unknown> };
type Adena = {
  AddEstablish(name: string): Promise<AdenaReply>;
  GetAccount(): Promise<AdenaReply>;
  AddNetwork(network: { chainId: string; chainName: string; rpcUrl: string }): Promise<AdenaReply>;
  SwitchNetwork(chainId: string): Promise<AdenaReply>;
  SignArbitrary(request: { signer: string; data: string }): Promise<AdenaReply>;
  DoContract(request: { messages: { type: string; value: Record<string, unknown> }[]; memo?: string }): Promise<AdenaReply>;
  On?(event: "changedAccount" | "changedNetwork", handler: () => void): void;
};

declare global {
  interface Window {
    adena?: Adena;
  }
}

export type WalletStatus = "checking" | "mobile" | "missing" | "disconnected" | "connected";

type Wallet = {
  status: WalletStatus;
  address: string | null;
  error: string | null;
  connect: () => Promise<void>;
  /** Asks Adena to sign and send one call to the Rubric realm. */
  /** `expectCaller`: the address the call was prepared for (a vote's seal is bound to it); the call is refused if Adena is on another account now. */
  call: (func: string, args: string[], sendUgnot?: number, expectCaller?: string) => Promise<void>;
  /** Asks Adena to sign a text message. Free: not a transaction, and nothing is sent. */
  sign: (message: string) => Promise<{ pubKey: { typeUrl: string; value: string }; signature: string }>;
  /** Goes up after every successful call, so pages know to read again. */
  version: number;
};

const WalletContext = createContext<Wallet | null>(null);

export function useWallet(): Wallet {
  const wallet = useContext(WalletContext);
  if (!wallet) throw new Error("WalletProvider is missing");
  return wallet;
}

function failure(reply: AdenaReply): Error {
  return new Error(describeAdena(reply));
}

async function account(adena: Adena): Promise<string> {
  let reply = await adena.GetAccount();
  if (reply.status !== "success") throw failure(reply);
  if (reply.data?.chainId !== CHAIN_ID) {
    const switched = await adena.SwitchNetwork(CHAIN_ID);
    if (switched.status !== "success" && switched.type === "WALLET_LOCKED") throw failure(switched);
    if (switched.status !== "success" && switched.type === "UNADDED_NETWORK") {
      const added = await adena.AddNetwork({ chainId: CHAIN_ID, chainName: CHAIN_NAME, rpcUrl: RPC_URL });
      if (added.status !== "success") throw failure(added);
      await adena.SwitchNetwork(CHAIN_ID);
    }
    reply = await adena.GetAccount();
    if (reply.status !== "success") throw failure(reply);
    if (reply.data?.chainId !== CHAIN_ID) {
      throw new Error(WRONG_NETWORK_TEXT);
    }
  }
  return String(reply.data.address);
}

const REMEMBER = "rubric:connected";
const remember = (on: boolean) => {
  try {
    if (on) localStorage.setItem(REMEMBER, "1");
    else localStorage.removeItem(REMEMBER);
  } catch {
    // storage is optional
  }
};

export function WalletProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>("checking");
  const [address, setAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const connect = useCallback(async () => {
    const adena = window.adena;
    if (!adena) return;
    setError(null);
    try {
      const reply = await adena.AddEstablish("Rubric");
      if (reply.status !== "success" && reply.type !== "ALREADY_CONNECTED") throw failure(reply);
      setAddress(await account(adena));
      setStatus("connected");
      remember(true);
    } catch (err) {
      setError(describeThrown(err));
    }
  }, []);

  useEffect(() => {
    let tries = 0;
    // Extensions inject window.adena shortly after the page loads.
    const timer = setInterval(() => {
      if (window.adena) {
        clearInterval(timer);
        setStatus("disconnected");
        const refresh = () => void connect();
        let wanted = false;
        try {
          wanted = localStorage.getItem(REMEMBER) === "1";
        } catch {
          // storage is optional
        }
        if (wanted) refresh();
        window.adena.On?.("changedAccount", refresh);
        window.adena.On?.("changedNetwork", refresh);
      } else if (++tries > 10) {
        clearInterval(timer);
        setStatus(/Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent) ? "mobile" : "missing");
      }
    }, 150);
    return () => clearInterval(timer);
  }, [connect]);

  const call = useCallback(async (func: string, args: string[], sendUgnot = 0, expectCaller?: string) => {
    const adena = window.adena;
    if (!adena) throw new Error("Adena is not installed.");
    if (pool.down) throw new Error("The Gno.land testnet server is down or re-syncing. Your votes are safe on chain. Try again in a few minutes.");
    const caller = await account(adena);
    assertCaller(caller, expectCaller);
    const reply = await adena.DoContract({
      messages: [
        {
          type: "/vm.m_call",
          value: { caller, send: sendUgnot ? `${sendUgnot}ugnot` : "", pkg_path: currentRealm(), func, args },
        },
      ],
      memo: "Rubric",
    });
    if (reply.status !== "success") throw failure(reply);
    setVersion((v) => v + 1);
  }, []);

  const sign = useCallback(async (message: string) => {
    const adena = window.adena;
    if (!adena) throw new Error("Adena is not installed.");
    if (typeof adena.SignArbitrary !== "function") throw new Error("Update the Adena extension to sign messages.");
    const signer = await account(adena);
    const reply = await adena.SignArbitrary({ signer, data: message });
    if (reply.status !== "success") throw failure(reply);
    const proof = reply.data?.signature as { pubKey: { typeUrl: string; value: string }; signature: string } | undefined;
    if (!proof) throw new Error("Adena sent no signature.");
    return proof;
  }, []);

  const value = useMemo(
    () => ({ status, address, error, connect, call, sign, version }),
    [status, address, error, connect, call, sign, version],
  );
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}
