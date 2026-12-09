// The test alert, the site bound into the signed challenge, and when the webhook is set.
import { createClient } from "@libsql/client";
import { encodeSecp256k1Pubkey, pubkeyToAddress } from "@cosmjs/amino";
import { Secp256k1, sha256 } from "@cosmjs/crypto";
import { toBase64 } from "@cosmjs/encoding";
import { describe, expect, it } from "vitest";
import { answer, TEST_TEXT, TEST_WINDOW_MS } from "../lib/server/alerts/account";
import { requestOrigin } from "../lib/server/alerts/origin";
import { newChallenge, newSession, openChallenge, signBytes } from "../lib/server/alerts/proof";
import { Store } from "../lib/server/alerts/store";
import type { Message } from "../lib/server/alerts/telegram";

const TOKEN = "123456:test-token";
const NOW = 1_800_000_000_000;
const SITE = "https://rubric.example";

async function wallet() {
  const pair = await Secp256k1.makeKeypair(sha256(new Uint8Array([7])));
  const key = Secp256k1.compressPubkey(pair.pubkey);
  const address = pubkeyToAddress(encodeSecp256k1Pubkey(key), "g");
  const sign = async (message: string) => {
    const sig = await Secp256k1.createSignature(sha256(signBytes(address, message)), pair.privkey);
    return { pubKey: { typeUrl: "/tm.PubKeySecp256k1" as const, value: toBase64(key) }, signature: toBase64(sig.toFixedLength().slice(0, 64)) };
  };
  return { address, sign };
}

async function linked(address: string, chat = "chat-1") {
  const store = await Store.open(createClient({ url: ":memory:" }));
  await store.putCode("code", address, NOW + 1000, NOW);
  await store.link("code", chat, NOW);
  return store;
}

function bot() {
  const sent: { chat: string; message: Message }[] = [];
  let hooks = 0;
  return { sent, hooks: () => hooks, send: async (chat: string, message: Message) => void sent.push({ chat, message }), setWebhook: async () => void hooks++ };
}

describe("the test alert", () => {
  it("goes only to the wallet's own chat, with the plain text", async () => {
    const me = await wallet();
    const store = await linked(me.address, "mine");
    await store.putCode("other", "g1other", NOW + 1000, NOW);
    await store.link("other", "theirs", NOW);
    const b = bot();
    const session = newSession(TOKEN, me.address, NOW);
    const done = await answer({ action: "test", address: me.address, session }, TOKEN, store, NOW, { bot: b });
    expect(done.status).toBe(200);
    expect(b.sent).toEqual([{ chat: "mine", message: { text: TEST_TEXT, buttons: [] } }]);
    expect(TEST_TEXT).toBe("Rubric test alert: your Telegram alerts work.");
  });

  it("needs a valid session and a linked chat", async () => {
    const me = await wallet();
    const store = await linked(me.address);
    const b = bot();
    expect((await answer({ action: "test", address: me.address, session: "1.abc" }, TOKEN, store, NOW, { bot: b })).status).toBe(401);
    const lonely = await Store.open(createClient({ url: ":memory:" }));
    const session = newSession(TOKEN, me.address, NOW);
    expect((await answer({ action: "test", address: me.address, session }, TOKEN, lonely, NOW, { bot: b })).status).toBe(409);
    expect(b.sent).toHaveLength(0);
  });

  it("allows one a minute per wallet and says how long to wait", async () => {
    const me = await wallet();
    const store = await linked(me.address);
    const b = bot();
    const session = newSession(TOKEN, me.address, NOW);
    const test = (now: number) => answer({ action: "test", address: me.address, session }, TOKEN, store, now, { bot: b });
    expect((await test(NOW)).status).toBe(200);
    const again = await test(NOW + 20_000);
    expect(again.status).toBe(429);
    expect(again.body.error).toBe("Wait 40 seconds before sending another test alert.");
    expect((await test(NOW + TEST_WINDOW_MS)).status).toBe(200);
    expect(b.sent).toHaveLength(2);
  });

  it("does not use up the minute when Telegram fails", async () => {
    const me = await wallet();
    const store = await linked(me.address);
    const session = newSession(TOKEN, me.address, NOW);
    const broken = { send: async () => { throw new Error("down"); }, setWebhook: async () => {} };
    await expect(answer({ action: "test", address: me.address, session }, TOKEN, store, NOW, { bot: broken })).rejects.toThrow("down");
    const b = bot();
    expect((await answer({ action: "test", address: me.address, session }, TOKEN, store, NOW + 1000, { bot: b })).status).toBe(200);
  });
});

describe("the site in the signed challenge", () => {
  it("names the site, and a ticket only opens for that site", () => {
    const { ticket, message } = newChallenge(TOKEN, "g1a", NOW, SITE);
    expect(message).toContain(`Site: ${SITE}`);
    expect(openChallenge(TOKEN, "g1a", ticket, NOW, SITE)?.message).toBe(message);
    expect(openChallenge(TOKEN, "g1a", ticket, NOW, "https://rubric-lookalike.example")).toBeNull();
  });

  it("accepts a request only from this server's own origin", () => {
    const req = (headers: Record<string, string>) => new Request("https://x.test/api/alerts", { method: "POST", headers });
    expect(requestOrigin(req({ origin: SITE, host: "rubric.example" }))).toBe(SITE);
    expect(requestOrigin(req({ origin: "https://evil.example", host: "rubric.example" }))).toBeNull();
    expect(requestOrigin(req({ host: "rubric.example" }))).toBeNull();
    expect(requestOrigin(req({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe("http://localhost:3000");
  });

  it("sets the webhook only after the signature checks out", async () => {
    const me = await wallet();
    const store = await Store.open(createClient({ url: ":memory:" }));
    const b = bot();
    const { ticket, message } = newChallenge(TOKEN, me.address, NOW, SITE);
    const forged = { ...(await me.sign(message)), signature: toBase64(new Uint8Array(64)) };
    const bad = await answer({ action: "connect", address: me.address, ticket, proof: forged }, TOKEN, store, NOW, { origin: SITE, bot: b });
    expect(bad.status).toBe(401);
    expect(b.hooks()).toBe(0);
    const good = await answer({ action: "connect", address: me.address, ticket, proof: await me.sign(message) }, TOKEN, store, NOW, { origin: SITE, bot: b });
    expect(good.status).toBe(200);
    expect(b.hooks()).toBe(1);
    // A signature collected for another site is worth nothing here.
    const other = newChallenge(TOKEN, me.address, NOW, "https://rubric-lookalike.example");
    const stolen = await answer({ action: "connect", address: me.address, ticket: other.ticket, proof: await me.sign(other.message) }, TOKEN, store, NOW, { origin: SITE, bot: b });
    expect(stolen.status).toBe(401);
  });
});
