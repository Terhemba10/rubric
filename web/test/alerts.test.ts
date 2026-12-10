// Telegram alerts: proof of wallet ownership, the private store, the bot, and what is sent when.
import { createClient } from "@libsql/client";
import { encodeSecp256k1Pubkey, pubkeyToAddress } from "@cosmjs/amino";
import { Secp256k1, sha256 } from "@cosmjs/crypto";
import { toBase64 } from "@cosmjs/encoding";
import { describe, expect, it } from "vitest";
import type { RaterInfo, RoundInfo, TaskInfo } from "../lib/chain/types";
import { publicHealth } from "../lib/server/alerts/health";
import { answer } from "../lib/server/alerts/account";
import { handleUpdate } from "../lib/server/alerts/bot";
import * as say from "../lib/server/alerts/messages";
import { digest, newChallenge, newSession, openChallenge, sessionValid, signBytes, signedBy } from "../lib/server/alerts/proof";
import { runAlerts, SOON_BLOCKS, type Chain } from "../lib/server/alerts/send";
import { Store } from "../lib/server/alerts/store";
import { TelegramError, type Message } from "../lib/server/alerts/telegram";

const TOKEN = "123456:test-token";
const NOW = 1_800_000_000_000;

async function wallet(seed: number) {
  const pair = await Secp256k1.makeKeypair(sha256(new Uint8Array([seed])));
  const key = Secp256k1.compressPubkey(pair.pubkey);
  const address = pubkeyToAddress(encodeSecp256k1Pubkey(key), "g");
  const signAs = async (message: string, forAddress = address) => {
    const sig = await Secp256k1.createSignature(sha256(signBytes(forAddress, message)), pair.privkey);
    return { pubKey: { typeUrl: "/tm.PubKeySecp256k1" as const, value: toBase64(key) }, signature: toBase64(sig.toFixedLength().slice(0, 64)) };
  };
  return { address, signAs };
}

const memory = async () => Store.open(createClient({ url: ":memory:" }));

describe("the public webhook check", () => {
  it("shows only whether it is ours and healthy, never Telegram's error text", () => {
    const shown = publicHealth({ url: "https://rubric-jury.vercel.app/api/telegram", last_error_date: 0, last_error_message: "secret detail" } as never);
    expect(shown).toEqual({ ours: true, healthy: true });
    expect(publicHealth({ url: "https://elsewhere.example/hook", last_error_date: 1700000000 })).toEqual({ ours: false, healthy: false });
  });
});

describe("proof of wallet ownership", () => {
  it("accepts the owner's signature and nobody else's", async () => {
    const [me, other] = [await wallet(1), await wallet(2)];
    const proof = await me.signAs("hello");
    expect(await signedBy(me.address, "hello", proof)).toBe(true);
    expect(await signedBy(me.address, "hello!", proof)).toBe(false);
    expect(await signedBy(other.address, "hello", proof)).toBe(false);
    expect(await signedBy(other.address, "hello", await other.signAs("hello", me.address))).toBe(false);
    expect(await signedBy(me.address, "hello", { ...proof, signature: toBase64(new Uint8Array(64)) })).toBe(false);
  });

  it("issues challenges that are only good for their wallet, for ten minutes", () => {
    const { ticket } = newChallenge(TOKEN, "g1a", NOW);
    expect(openChallenge(TOKEN, "g1a", ticket, NOW + 9 * 60_000)?.message).toContain("Wallet: g1a");
    expect(openChallenge(TOKEN, "g1b", ticket, NOW)).toBeNull();
    expect(openChallenge(TOKEN, "g1a", ticket, NOW + 11 * 60_000)).toBeNull();
    expect(openChallenge("other-token", "g1a", ticket, NOW)).toBeNull();
    expect(openChallenge(TOKEN, "g1a", ticket.replace(/.$/, (c) => (c === "0" ? "1" : "0")), NOW)).toBeNull();
  });

  it("makes sessions that belong to one wallet and expire", () => {
    const session = newSession(TOKEN, "g1a", NOW);
    expect(sessionValid(TOKEN, "g1a", session, NOW + 1000)).toBe(true);
    expect(sessionValid(TOKEN, "g1b", session, NOW)).toBe(false);
    expect(sessionValid(TOKEN, "g1a", session, NOW + 31 * 24 * 60 * 60_000)).toBe(false);
  });
});

describe("the account answers", () => {
  const ask = async (store: Store, me: Awaited<ReturnType<typeof wallet>>, now = NOW) => {
    const { body } = await answer({ action: "challenge", address: me.address }, TOKEN, store, now);
    const proof = await me.signAs(String(body.message));
    return { ticket: String(body.ticket), proof };
  };

  it("connects after a good signature, once per signature", async () => {
    const store = await memory();
    const me = await wallet(1);
    const { ticket, proof } = await ask(store, me);
    const first = await answer({ action: "connect", address: me.address, ticket, proof }, TOKEN, store, NOW);
    expect(first.status).toBe(200);
    expect(String(first.body.link)).toMatch(/^https:\/\/t\.me\/RubricAlertsBot\?start=[A-Za-z0-9_-]{32}$/);
    expect(first.body.linked).toBe(false);
    const replay = await answer({ action: "connect", address: me.address, ticket, proof }, TOKEN, store, NOW + 1000);
    expect(replay.status).toBe(401);
  });

  it("refuses someone else's wallet, a stale ticket and a forged session", async () => {
    const store = await memory();
    const [me, thief] = [await wallet(1), await wallet(2)];
    const { ticket, proof } = await ask(store, thief);
    // The thief's signature for the thief's challenge does not open mine.
    expect((await answer({ action: "connect", address: me.address, ticket, proof }, TOKEN, store, NOW)).status).toBe(401);
    const mine = await ask(store, me);
    expect((await answer({ action: "connect", address: me.address, ...mine }, TOKEN, store, NOW + 11 * 60_000)).status).toBe(401);
    expect((await answer({ action: "status", address: me.address, session: "1.abc" }, TOKEN, store, NOW)).status).toBe(401);
  });

  it("links through the bot, shows as connected, and disconnect deletes everything", async () => {
    const store = await memory();
    const me = await wallet(1);
    const { ticket, proof } = await ask(store, me);
    const done = await answer({ action: "connect", address: me.address, ticket, proof }, TOKEN, store, NOW);
    const code = String(done.body.link).split("start=")[1];
    const said: string[] = [];
    const bot = { send: async (_: string, m: Message) => void said.push(m.text), acknowledge: async () => {} };
    await handleUpdate({ message: { chat: { id: 42, type: "private" }, text: `/start ${code}` } }, store, bot, NOW + 1000);
    expect(said[0]).toContain("Alerts are on");
    const session = String(done.body.session);
    expect((await answer({ action: "status", address: me.address, session }, TOKEN, store, NOW)).body.linked).toBe(true);
    await store.watch(me.address, 7);
    await store.claim(me.address, 7, 0, "drawn");
    await answer({ action: "disconnect", address: me.address, session }, TOKEN, store, NOW);
    expect(await store.isLinked(me.address)).toBe(false);
    expect(await store.watching(me.address)).toEqual([]);
    expect(await store.claim(me.address, 7, 0, "drawn")).toBe(true); // the memory of what was sent is gone too
  });
});

describe("the bot", () => {
  const talk = async (store: Store, text: string, type = "private", now = NOW) => {
    const said: Message[] = [];
    await handleUpdate({ message: { chat: { id: 9, type }, text } }, store, { send: async (_, m) => void said.push(m), acknowledge: async () => {} }, now);
    return said;
  };

  it("uses a link code once and not after it expired", async () => {
    const store = await memory();
    await store.putCode(digest("A".repeat(32)), "g1a", NOW + 600_000, NOW);
    expect((await talk(store, `/start ${"A".repeat(32)}`))[0].text).toContain("Alerts are on");
    expect((await talk(store, `/start ${"A".repeat(32)}`))[0].text).toContain("used or has expired");
    await store.putCode(digest("B".repeat(32)), "g1b", NOW + 600_000, NOW);
    expect((await talk(store, `/start ${"B".repeat(32)}`, "private", NOW + 700_000))[0].text).toContain("used or has expired");
  });

  it("stops alerts on /stop, stop and the button, and ignores groups", async () => {
    const store = await memory();
    for (const word of ["/stop", "STOP", "/stop@RubricAlertsBot"]) {
      await store.putCode(digest("C".repeat(32)), "g1a", NOW + 1, NOW);
      await store.link(digest("C".repeat(32)), "9", NOW);
      expect((await talk(store, word))[0].text).toContain("Alerts are off");
      expect(await store.isLinked("g1a")).toBe(false);
    }
    await store.putCode(digest("D".repeat(32)), "g1a", NOW + 1, NOW);
    await store.link(digest("D".repeat(32)), "9", NOW);
    expect(await talk(store, "/stop", "group")).toEqual([]);
    expect(await store.isLinked("g1a")).toBe(true);
    const said: Message[] = [];
    await handleUpdate({ callback_query: { id: "x", data: "stop", message: { chat: { id: 9, type: "private" } } } }, store, { send: async (_, m) => void said.push(m), acknowledge: async () => {} }, NOW);
    expect(await store.isLinked("g1a")).toBe(false);
    expect(said[0].text).toContain("Alerts are off");
  });
});

// ----- what is sent, and when -----
const ME = "g1me";
const seat = (over: Partial<RoundInfo["seats"][number]> = {}) => ({ juror: ME, committed: false, revealed: false, vote: 0, result: "pending" as const, delta: 0, ...over });
const round = (over: Partial<RoundInfo> = {}): RoundInfo => ({
  index: 0, drawnAt: 100, commitEnd: 2000, revealEnd: 4000, appealEnd: 0, tallied: false, winner: 0, tally: [], abstained: 0, appellant: "", fee: 0, seats: [seat()], ...over,
});
const task = (phase: TaskInfo["case"]["phase"], ruling = 0, rounds = 1): TaskInfo => ({
  id: 10, kind: "ab", category: "e2e-test", question: "q", prompt: "p", answerA: "a", answerB: "b", rubric: "r",
  format: "text", imageAURL: "", imageASha: "", imageBURL: "", imageBSha: "", requester: "", approver: "", reasoning: "", reasonBy: "", panel: 3, expertsOnly: false, expertsNeeded: 0, minutes: 0, answerC: "", answerD: "", projectID: 0, projectTitle: "", guidelines: "",
  case: { id: 10, options: 2, phase, needsAdvance: false, canDraw: false, ruling, rounds, reward: 0, fees: 0, createdAt: 0, drawFrom: 0, drawDeadline: 0 },
});

function world() {
  const state = { height: 150, task: task("commit"), rounds: [round()], active: [10] };
  const chain: Chain = {
    getHeight: async () => state.height,
    getRater: async () => ({ juror: { activeCases: state.active } }) as unknown as RaterInfo,
    getTask: async () => state.task,
    getRound: async (_, i) => state.rounds[i] ?? null,
  };
  const sent: { chat: string; message: Message }[] = [];
  const bot = { send: async (chat: string, message: Message) => void sent.push({ chat, message }) };
  return { state, chain, sent, bot };
}

describe("alerts for a juror", () => {
  const subscribe = async (store: Store) => {
    await store.putCode(digest("E".repeat(32)), ME, NOW + 1, NOW);
    await store.link(digest("E".repeat(32)), "555", NOW);
  };

  it("sends drawn, reveal and settled once each, with a link to the case", async () => {
    const store = await memory();
    await subscribe(store);
    const w = world();
    const log = () => {};
    await runAlerts(store, w.bot, w.chain, log);
    await runAlerts(store, w.bot, w.chain, log); // a second pass must not repeat it
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0].message.text).toContain("drawn for case #0010");
    expect(w.sent[0].message.text).toContain("20%");
    expect(w.sent[0].message.buttons.some((b) => "url" in b && b.url.endsWith("/cases/10"))).toBe(true);
    expect(w.sent[0].message.buttons.some((b) => "callback_data" in b && b.callback_data === "stop")).toBe(true);

    w.state.task = task("reveal");
    w.state.rounds = [round({ seats: [seat({ committed: true })] })];
    w.state.height = 2100;
    await runAlerts(store, w.bot, w.chain, log);
    await runAlerts(store, w.bot, w.chain, log);
    expect(w.sent).toHaveLength(2);
    expect(w.sent[1].message.text).toContain("Reveal is open");

    w.state.task = task("final", 2);
    w.state.rounds = [round({ tallied: true, winner: 2, seats: [seat({ committed: true, revealed: true, vote: 2, result: "coherent", delta: 166667 })] })];
    w.state.active = []; // a settled case leaves the juror's active list
    await runAlerts(store, w.bot, w.chain, log);
    await runAlerts(store, w.bot, w.chain, log);
    expect(w.sent).toHaveLength(3);
    expect(w.sent[2].message.text).toContain("Verdict: B");
    expect(w.sent[2].message.text).toContain("You voted B");
    expect(w.sent[2].message.text).toContain("+0.17 GNOT");
    expect(await store.watching(ME)).toEqual([]);
  });

  it("warns 30 minutes before the reveal ends, instead of the gentle notice", async () => {
    const store = await memory();
    await subscribe(store);
    const w = world();
    w.state.task = task("reveal");
    w.state.rounds = [round({ seats: [seat({ committed: true })] })];
    w.state.height = 4000 - SOON_BLOCKS + 1;
    await runAlerts(store, w.bot, w.chain, () => {});
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0].message.text).toContain("left to reveal");
    expect(w.sent[0].message.text).toContain("20% penalty");
    await runAlerts(store, w.bot, w.chain, () => {});
    expect(w.sent).toHaveLength(1);
  });

  it("sends nothing to someone who already voted or already revealed", async () => {
    const store = await memory();
    await subscribe(store);
    const w = world();
    w.state.rounds = [round({ seats: [seat({ committed: true })] })];
    await runAlerts(store, w.bot, w.chain, () => {});
    w.state.task = task("reveal");
    w.state.rounds = [round({ seats: [seat({ committed: true, revealed: true, vote: 1 })] })];
    w.state.height = 3900;
    await runAlerts(store, w.bot, w.chain, () => {});
    expect(w.sent).toHaveLength(0);
  });

  it("sends a settled alert missed during an outage once the chain is readable, without a duplicate", async () => {
    const store = await memory();
    await subscribe(store);
    const w = world();
    // The case was drawn and settled while every read failed: it was never watched and is no longer active.
    w.state.task = task("final", 2);
    w.state.rounds = [round({ tallied: true, winner: 2, seats: [seat({ committed: true, revealed: true, vote: 2, result: "coherent", delta: 166667 })] })];
    w.state.active = [];
    const down: Chain = { ...w.chain, getHeight: async () => { throw new Error("chain unavailable"); } };
    await runAlerts(store, w.bot, down, () => {}).catch(() => {});
    expect(w.sent).toHaveLength(0);
    const up: Chain = { ...w.chain, getCaseCount: async () => 10, getTask: async (id) => (id === 10 ? w.state.task : null) };
    await runAlerts(store, w.bot, up, () => {});
    await runAlerts(store, w.bot, up, () => {});
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0].message.text).toContain("Verdict: B");
    expect(await store.settledCases(ME)).toEqual(new Set([10]));
  });

  it("tells a juror who missed the vote what it cost", () => {
    const missed = task("final", 2);
    const r = [round({ tallied: true, winner: 2, seats: [seat({ result: "missed", delta: -100000 })] })];
    const m = say.settled(missed, ME, r);
    expect(m.text).toContain("You did not vote.");
    expect(m.text).toContain("−0.10 GNOT");
  });

  it("tries again after a failed send, and forgets a chat that blocked the bot", async () => {
    const store = await memory();
    await subscribe(store);
    const w = world();
    let fail: Error | null = new TelegramError("Telegram sendMessage: 502 bad gateway", 502);
    const flaky = { send: async (chat: string, m: Message) => { if (fail) throw fail; await w.bot.send(chat, m); } };
    const logs: string[] = [];
    await runAlerts(store, flaky, w.chain, (_, m) => logs.push(m));
    expect(w.sent).toHaveLength(0);
    expect(logs.join(" ")).not.toContain("555"); // the chat id is never logged
    fail = null;
    await runAlerts(store, flaky, w.chain, () => {});
    expect(w.sent).toHaveLength(1);
    w.state.task = task("reveal");
    w.state.rounds = [round({ seats: [seat({ committed: true })] })];
    w.state.height = 2100;
    fail = new TelegramError("Telegram sendMessage: 403 Forbidden: bot was blocked by the user", 403);
    await runAlerts(store, flaky, w.chain, () => {});
    expect(await store.isLinked(ME)).toBe(false);
  });
});
