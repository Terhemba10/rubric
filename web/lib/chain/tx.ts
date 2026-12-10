// Signing and sending realm calls from a server-held wallet (the AI judge and
// the drawer). Browser users sign with Adena instead; nothing here ships to them.
import { createHash } from "node:crypto";
import { decodeTxMessages, fundsToCoins, GnoWallet, MsgCall } from "@gnolang/gno-js-client";
import { TransactionEndpoint, type Tx } from "@gnolang/tm2-js-client";
import { CHAIN_ID, DENOM } from "../config";
import { currentRealm } from "./realm";
import { getProvider } from "./reads";

export type Call = {
  func: string;
  args?: string[];
  /** ugnot sent with the call */
  send?: number;
  /** most ugnot the call may lock as storage deposit */
  maxDeposit: number;
};

export type Sent = { hash: string; gasUsed: number };

const SIMULATE_GAS = 800_000_000;
const SIMULATE_FEE = 1_000_000; // ugnot; only offered while simulating
const UGNOT_PER_GAS = 1 / 900; // a little above the Onyx minimum of 0.001

export async function openWallet(mnemonic: string): Promise<GnoWallet> {
  const wallet = await GnoWallet.fromMnemonic(mnemonic.trim());
  const provider = await getProvider();
  // The chain id is part of what gets signed: never sign for another chain.
  const { network } = (await provider.getStatus()).node_info;
  if (network !== CHAIN_ID) throw new Error(`RPC serves ${network}, expected ${CHAIN_ID}`);
  wallet.connect(provider);
  return wallet;
}

async function build(wallet: GnoWallet, call: Call, gas: number, fee: number): Promise<Tx> {
  const message = {
    caller: await wallet.getAddress(),
    send: fundsToCoins(call.send ? new Map([[DENOM, call.send]]) : undefined),
    max_deposit: fundsToCoins(new Map([[DENOM, call.maxDeposit]])),
    pkg_path: currentRealm(),
    func: call.func,
    args: call.args ?? [],
  };
  const tx: Tx = {
    messages: [{ type_url: "/vm.m_call", value: MsgCall.encode(message).finish() }],
    fee: { gas_wanted: BigInt(gas), gas_fee: `${fee}${DENOM}` },
    memo: "",
    signatures: [],
  };
  return wallet.signTransaction(tx, decodeTxMessages);
}

/** Runs the call without sending it. Throws with the realm's error if it would fail. */
export async function simulate(wallet: GnoWallet, call: Call): Promise<number> {
  const tx = await build(wallet, call, SIMULATE_GAS, SIMULATE_FEE);
  const res = await wallet.simulateTx(tx); // throws if the call fails
  if (res.response_base?.error) throw new Error(`${call.func}: ${res.response_base.log}`);
  return Number(res.gas_used);
}

/** Simulates, then broadcasts with 30% gas headroom and waits for the block. */
export async function send(wallet: GnoWallet, call: Call): Promise<Sent> {
  const used = await simulate(wallet, call);
  const gas = Math.ceil(used * 1.3) + 500_000;
  const tx = await build(wallet, call, gas, Math.ceil(gas * UGNOT_PER_GAS) + 1000);
  const res = await wallet.sendTransaction(tx, TransactionEndpoint.BROADCAST_TX_COMMIT);
  return { hash: res.hash, gasUsed: Number(res.deliver_tx.GasUsed) };
}

export const sha256hex = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");
