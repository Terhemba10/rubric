import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import { alertLowDrawer } from "../lib/server/alerts/drawer-funds";
import { Store } from "../lib/server/alerts/store";
import type { Message } from "../lib/server/alerts/telegram";

const OWNER = "g1owner";
const DRAWER = "g1drawer";
const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

async function setup() {
  const store = await Store.open(createClient({ url: ":memory:" }));
  for (const [address, chat] of [[OWNER, "chat-owner"], ["g1rater", "chat-rater"]]) {
    await store.putCode(address, address, NOW + 1000, NOW);
    await store.link(address, chat, NOW);
  }
  const sent: { chat: string; message: Message }[] = [];
  const bot = { send: async (chat: string, message: Message) => void sent.push({ chat, message }) };
  const logs: string[] = [];
  return { store, bot, sent, logs, log: (_: string, m: string) => void logs.push(m) };
}

describe("the drawer wallet alert", () => {
  it("tells only the owner, with the amount and the address", async () => {
    const { store, bot, sent, log } = await setup();
    await alertLowDrawer(store, bot, { address: DRAWER, balance: 3_500_000, owner: OWNER, now: NOW }, log);
    expect(sent).toHaveLength(1);
    expect(sent[0].chat).toBe("chat-owner");
    expect(sent[0].message.text).toBe("Rubric drawer wallet is low: 3.50 GNOT. Fund address g1drawer (testnet faucet).");
  });

  it("alerts separately for a low judge wallet, which needs gas to reveal", async () => {
    const { store, bot, sent, log } = await setup();
    const funds = { address: DRAWER, balance: 1_000_000, owner: OWNER, now: NOW };
    await alertLowDrawer(store, bot, funds, log);
    await alertLowDrawer(store, bot, { ...funds, address: "g1judge", who: "judge" }, log);
    expect(sent).toHaveLength(2);
    expect(sent[1].message.text).toBe("Rubric judge wallet is low: 1.00 GNOT. Fund address g1judge (testnet faucet).");
    await alertLowDrawer(store, bot, { ...funds, address: "g1judge", who: "judge", now: NOW + 60_000 }, log);
    expect(sent).toHaveLength(2);
  });

  it("sends once in 24 hours, then again the next day", async () => {
    const { store, bot, sent, log } = await setup();
    const funds = { address: DRAWER, balance: 1_000_000, owner: OWNER, now: NOW };
    await alertLowDrawer(store, bot, funds, log);
    await alertLowDrawer(store, bot, { ...funds, now: NOW + 60_000 }, log);
    expect(sent).toHaveLength(1);
    await alertLowDrawer(store, bot, { ...funds, now: NOW + DAY }, log);
    expect(sent).toHaveLength(2);
  });

  it("says nothing at 5 GNOT or more, and only logs without a bot", async () => {
    const { store, bot, sent, logs, log } = await setup();
    await alertLowDrawer(store, bot, { address: DRAWER, balance: 5_000_000, owner: OWNER, now: NOW }, log);
    expect(sent).toHaveLength(0);
    expect(logs).toHaveLength(0);
    await alertLowDrawer(null, null, { address: DRAWER, balance: 1, owner: OWNER, now: NOW }, log);
    expect(logs[0]).toContain("drawer wallet is low");
  });

  it("tries again after a failed send", async () => {
    const { store, sent, log } = await setup();
    const broken = { send: async () => { throw new Error("down"); } };
    const funds = { address: DRAWER, balance: 1, owner: OWNER, now: NOW };
    await expect(alertLowDrawer(store, broken, funds, log)).rejects.toThrow("down");
    await alertLowDrawer(store, { send: async (chat, message) => void sent.push({ chat, message }) }, funds, log);
    expect(sent).toHaveLength(1);
  });

  it("does not warn a wallet that is not the owner", async () => {
    const { store, bot, sent, log } = await setup();
    await alertLowDrawer(store, bot, { address: DRAWER, balance: 1, owner: "g1nobody", now: NOW }, log);
    expect(sent).toHaveLength(0);
  });
});
