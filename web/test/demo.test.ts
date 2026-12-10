import { createClient } from "@libsql/client";
import { describe, expect, it, vi } from "vitest";
import { REALM_PATH } from "@/lib/config";
import { checkLimits, DEMO_BOTS, isRealmPath, PER_DAY, PER_WALLET_MS, PRACTICE, shouldAutoApprove, testVote } from "@/lib/demo";
import { newChallenge } from "@/lib/server/alerts/proof";
import { answer, TITLE, type Deps } from "@/lib/server/demo/account";
import { DemoStore } from "@/lib/server/demo/store";

const raterState = vi.hoisted(() => ({ rater: { juror: { stake: 2_000_000 } } as unknown }));
vi.mock("@/lib/chain/reads", async (orig) => ({
  ...(await orig<typeof import("@/lib/chain/reads")>()),
  getConfig: async () => ({ minStake: 1_000_000 }),
  getRater: async () => raterState.rater,
}));

const DEMO = "gno.land/r/nym-rubric001/rubricdemo/v1";
const MAIN = "gno.land/r/nym-rubric001/rubric/v2";
const ME = "g1dmmzzhffye0rglfz57npuj5yhf52upawjsl4pm";
const base = { status: "pending", hidden: false, reward: 1, task: { category: "general", format: "text", kind: "ab", minutes: 3, imageAURL: "", imageBURL: "" } };

describe("practice rate limits", () => {
  const T = 10_000_000_000;
  it("allows the first request", () => expect(checkLimits([], ME, T)).toEqual({ ok: true }));
  it("allows one per wallet every 30 minutes", () => {
    const r = checkLimits([{ address: ME, at: T - 10 * 60_000 }], ME, T);
    expect(r).toMatchObject({ ok: false, why: "wallet", retryAfterMs: 20 * 60_000 });
    expect(checkLimits([{ address: ME, at: T - PER_WALLET_MS - 1 }], ME, T)).toEqual({ ok: true });
  });
  it("another wallet is not held back by this one", () => {
    expect(checkLimits([{ address: ME, at: T - 1000 }], "g1other", T)).toEqual({ ok: true });
  });
  it("stops at 20 a day over all wallets, then frees up", () => {
    const taken = Array.from({ length: PER_DAY }, (_, i) => ({ address: `g1w${i}`, at: T - 3 * 60 * 60_000 + i }));
    expect(checkLimits(taken, ME, T)).toMatchObject({ ok: false, why: "day" });
    expect(checkLimits(taken, ME, T + 22 * 60 * 60_000)).toEqual({ ok: true });
  });
});

describe("auto-approve scope", () => {
  it("approves plain general A/B and score tasks on the practice realm only", () => {
    expect(shouldAutoApprove(DEMO, DEMO, base)).toBe(true);
    expect(shouldAutoApprove(DEMO, DEMO, { ...base, task: { ...base.task, kind: "score", format: "chat" } })).toBe(true);
  });
  it("never on the main realm or when no practice realm is set", () => {
    expect(shouldAutoApprove(MAIN, DEMO, base)).toBe(false);
    expect(shouldAutoApprove(REALM_PATH, REALM_PATH, base)).toBe(false);
    expect(shouldAutoApprove(DEMO, undefined, base)).toBe(false);
  });
  it("not for other domains, images, ranking, long estimates, hidden or decided requests", () => {
    for (const r of [
      { ...base, task: { ...base.task, category: "medical" } },
      { ...base, task: { ...base.task, imageAURL: "https://x/y.png" } },
      { ...base, task: { ...base.task, kind: "rank3" } },
      { ...base, task: { ...base.task, minutes: 60 } },
      { ...base, hidden: true },
      { ...base, status: "approved" },
    ]) expect(shouldAutoApprove(DEMO, DEMO, r)).toBe(false);
  });
  it("accepts only well-formed realm paths", () => {
    expect(isRealmPath(DEMO)).toBe(true);
    expect(isRealmPath("gno.land/p/x/y")).toBe(false);
    expect(isRealmPath("https://evil.example/r/a/b")).toBe(false);
    expect(isRealmPath(undefined)).toBe(false);
  });
});

describe("test raters", () => {
  it("vote the known better answer for our own tasks", () => {
    for (const p of PRACTICE) expect(testVote({ question: p.question, kind: "ab", case: {} as never }, "rater1")).toBe(p.better);
  });
  it("vote a valid option on a customer's task", () => {
    const v = testVote({ question: "Customer question", kind: "ab", case: {} as never }, "rater2");
    expect([1, 2]).toContain(v);
  });
  it("have published addresses", () => expect(Object.values(DEMO_BOTS).every((a) => /^g1[0-9a-z]{38}$/.test(a))).toBe(true));
});

describe("practice requests (account)", () => {
  async function deps(over: Partial<Deps> = {}) {
    const store = await DemoStore.open(createClient({ url: ":memory:" }));
    const posts: number[] = [];
    const d: Deps = { token: "secret", store, now: 1_000_000, origin: "https://x.test", realm: DEMO, post: async (s) => { posts.push(s); return { requestId: 1, caseId: 9 }; }, pass: async () => undefined, ...over };
    return { d, posts, store };
  }
  const bad = { pubKey: { typeUrl: "/tm.PubKeySecp256k1" as const, value: "AAAA" }, signature: "AAAA" };

  it("refuses a request with a bad signature and posts nothing", async () => {
    const { d, posts } = await deps();
    const { ticket } = newChallenge("secret", ME, 1_000_000, "https://x.test", { title: TITLE });
    expect((await answer({ action: "request", address: ME, ticket, proof: bad }, d)).status).toBe(401);
    expect(posts).toEqual([]);
  });

  it("refuses an expired or foreign ticket", async () => {
    const { d } = await deps();
    expect((await answer({ action: "request", address: ME, ticket: "1.2.3", proof: bad }, d)).status).toBe(401);
  });

  it("hands out a challenge", async () => {
    const { d } = await deps();
    const r = await answer({ action: "challenge", address: ME }, d);
    expect(r.status).toBe(200);
    expect(String(r.body.message)).toContain("practice");
  });

  it("keeps the slot only when the task was posted", async () => {
    const { store } = await deps();
    const slot = await store.reserve(ME, 5_000_000);
    expect("id" in slot).toBe(true);
    expect(await store.reserve(ME, 5_000_001)).toMatchObject({ ok: false, why: "wallet" });
    if ("id" in slot) await store.release(slot.id);
    expect("id" in (await store.reserve(ME, 5_000_002))).toBe(true);
  });

  it("remembers the last practice case of a wallet", async () => {
    const { d, store } = await deps();
    const slot = await store.reserve(ME, 5_000_000);
    if ("id" in slot) await store.attach(slot.id, 12);
    expect(((await answer({ action: "mine", address: ME }, d)).body.last as { caseId: number }).caseId).toBe(12);
  });
});
