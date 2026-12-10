import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import { form } from "@/lib/applications";
import { newSession, openChallenge } from "@/lib/server/alerts/proof";
import { answer, formDigest } from "@/lib/server/applications/account";
import { AppStore, MAX_PENDING } from "@/lib/server/applications/store";

const TOKEN = "test-secret";
const ME = "g1dmmzzhffye0rglfz57npuj5yhf52upawjsl4pm";
const OWNER = "g1pcsqq0mcuj8ndtasunuufed3pnwqaskv7pc6cs";
const good = { domain: "coding", years: 5, link: "https://example.com/me", summary: "Ten years of building and reviewing software for teams.", answers: ["a one", "a two", "a three"] };

const open = async () => AppStore.open(createClient({ url: ":memory:" }));
const deps = (store: AppStore, now = 1_000) => ({ token: TOKEN, store, now, origin: "https://x.test", staff: async () => [OWNER] });

describe("expert applications", () => {
  it("checks the form", () => {
    expect(form.safeParse(good).success).toBe(true);
    expect(form.safeParse({ ...good, summary: "x".repeat(501) }).success).toBe(false);
    expect(form.safeParse({ ...good, link: "javascript:alert(1)" }).success).toBe(false);
    expect(form.safeParse({ ...good, domain: "general" }).success).toBe(false);
    expect(form.safeParse({ ...good, answers: ["a", "b"] }).success).toBe(false);
  });

  it("refuses to sign a form for a domain with no questions", async () => {
    const store = await open();
    const r = await answer({ action: "challenge", address: ME, form: { ...good, domain: "education" } }, deps(store));
    expect(r.status).toBe(409);
  });

  it("binds the signed challenge to exactly this form", async () => {
    const store = await open();
    await store.setQuestions("coding", ["q one?", "q two?", "q three?"]);
    const r = await answer({ action: "challenge", address: ME, form: good }, deps(store));
    expect(r.status).toBe(200);
    const ticket = String(r.body.ticket);
    const scope = (f: typeof good) => ({ title: "Rubric: apply for an expert badge. This form is private.", content: formDigest(f) });
    expect(openChallenge(TOKEN, ME, ticket, 1_000, "https://x.test", scope(good))).not.toBeNull();
    expect(openChallenge(TOKEN, ME, ticket, 1_000, "https://x.test", scope({ ...good, summary: "A different summary, long enough to pass." }))).toBeNull();
  });

  it("keeps one application per wallet and domain, and deletes it after a decision", async () => {
    const store = await open();
    await store.submit(ME, good, 1);
    await store.submit(ME, { ...good, years: 9 }, 2);
    expect((await store.pending()).map((a) => a.years)).toEqual([9]);
    expect(await store.decide(ME, "coding", "approved", 3)).toBe(true);
    expect(await store.pending()).toEqual([]);
    expect(await store.decide(ME, "coding", "approved", 4)).toBe(false);
  });

  it("lets only staff with a session list or decide", async () => {
    const store = await open();
    await store.submit(ME, good, 1);
    const asOwner = { action: "list" as const, address: OWNER, session: newSession(TOKEN, OWNER, 1_000) };
    expect((await answer(asOwner, deps(store))).status).toBe(200);
    expect((await answer({ ...asOwner, session: "1.bad" }, deps(store))).status).toBe(401);
    const asMe = { action: "list" as const, address: ME, session: newSession(TOKEN, ME, 1_000) };
    expect((await answer(asMe, deps(store))).status).toBe(403);
    expect((await answer({ action: "review-challenge", address: ME }, deps(store))).status).toBe(403);
    expect((await answer({ action: "review-challenge", address: OWNER }, deps(store))).status).toBe(200);
  });

  it("stores 3 to 5 questions only", async () => {
    const store = await open();
    const s = newSession(TOKEN, OWNER, 1_000);
    const set = (questions: string[]) => answer({ action: "set-questions", address: OWNER, session: s, domain: "coding", questions }, deps(store));
    expect((await set(["only one?"])).status).toBe(400);
    expect((await set(["q one?", "q two?", "q three?"])).status).toBe(200);
    expect(await store.questions("coding")).toHaveLength(3);
  });
});


describe("the application queue cap", () => {
  const f = { domain: "medical", years: 3, link: "", summary: "s", answers: ["a"] };
  it("refuses a new applicant when full, still lets an existing one replace theirs, and holds under parallel submits", async () => {
    const store = await open();
    const results = await Promise.all(Array.from({ length: MAX_PENDING + 20 }, (_, i) => store.submit(`g1w${i}`, f as never, 1)));
    expect(results.filter(Boolean)).toHaveLength(MAX_PENDING);
    expect((await store.pending()).length).toBe(MAX_PENDING);
    expect(await store.submit("g1new", f as never, 2)).toBe(false);
    const first = results.findIndex(Boolean);
    expect(await store.submit(`g1w${first}`, { ...f, summary: "changed" } as never, 3)).toBe(true);
    expect((await store.pending()).find((a) => a.address === `g1w${first}`)?.summary).toBe("changed");
    expect((await store.pending()).length).toBe(MAX_PENDING);
  });
});
