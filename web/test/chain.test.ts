// Decoding is checked against real answers recorded from the realm on Onyx.
import { describe, expect, it } from "vitest";
import { bool, DecodeError, int, list, str } from "../lib/chain/decode";
import { juryConfig, raterInfo, roundInfo, taskInfo } from "../lib/chain/types";
import { drawChain, nextSecret } from "../lib/server/draw-chain";
import { candidateVotes, commitHash, saltFor } from "../lib/server/judge";
import { costText, question, RateLimited, toVote } from "../lib/server/verdict";
import { splitTestAccounts, TEST_ACCOUNTS } from "../lib/test-accounts";
import { geminiJudge } from "../lib/server/gemini";
import { providerFor, providers } from "../lib/server/providers";
import { errorText, seedShapeProblem } from "../lib/server/job";
import fixtures from "./fixtures/onyx.json";

const JUDGE = "g1es30pfmd22xfujnm25hk8qjuvgrp8eytg6mps7";

describe("decoding realm answers", () => {
  it("reads the jury config", () => {
    const cfg = juryConfig(fixtures.config[0]);
    expect(cfg).toMatchObject({ initialJurors: 3, minStake: 1_000_000, activationBlocks: 165, allowAbstain: true });
  });

  it("reads a list of case ids", () => {
    expect(list(int)(fixtures.openCases[0])).toEqual([1, 2]);
  });

  it("reads a task and its case", () => {
    const task = taskInfo(fixtures.task[0]);
    expect(bool(fixtures.task[1])).toBe(true);
    expect(task).toMatchObject({ id: 1, kind: "ab", category: "e2e-test", case: { options: 2, rounds: 1 } });
  });

  it("reads a counted round with its seats", () => {
    const round = roundInfo(fixtures.round[0]);
    expect(round.tallied).toBe(true);
    expect(round.tally).toEqual([0, 3, 0]);
    expect(round.seats).toHaveLength(3);
    expect(round.seats[0]).toMatchObject({ committed: true, revealed: true, vote: 1 });
  });

  it("reads a rater and the leaderboard", () => {
    expect(raterInfo(fixtures.rater[0])).toMatchObject({ address: JUDGE, ai: true, model: "e2e test model" });
    expect(list(raterInfo)(fixtures.leaderboard[0])).toHaveLength(2);
  });

  it("refuses a shape it does not know", () => {
    expect(() => roundInfo(fixtures.rater[0])).toThrow(DecodeError);
  });
});

describe("the AI judge", () => {
  it("seals votes exactly as the realm checks them", () => {
    expect(commitHash(2, "0123456789abcdef0123", JUDGE)).toBe(str(fixtures.commitHash[0]));
  });

  it("derives a different salt for every case, round and seed", () => {
    const salts = [saltFor("a", 1, 0), saltFor("a", 1, 1), saltFor("a", 2, 0), saltFor("b", 1, 0)];
    expect(new Set(salts).size).toBe(4);
    expect(saltFor("a", 1, 0)).toBe(salts[0]);
    expect(salts[0]).toMatch(/^[0-9a-f]{64}$/);
  });

  it("tries abstain only when it may abstain", () => {
    expect(candidateVotes(2, false)).toEqual([1, 2]);
    expect(candidateVotes(5, true)).toEqual([1, 2, 3, 4, 5, 255]);
  });

  it("maps answers to votes and marks the material as data", () => {
    expect(["A", "B", "4"].map(toVote)).toEqual([1, 2, 4]);
    const text = question(taskInfo(fixtures.task[0]));
    expect(text).toContain("<answer_a>");
    expect(text).toContain("<rubric>");
  });
});

describe("the draw chain", () => {
  it("matches the script that prints the anchor", async () => {
    const script = await import("../../judge/scripts/draw-chain.mjs");
    expect(drawChain("test words", 5)).toEqual(script.drawChain("test words", 5));
  });

  it("gives the secret behind the current anchor", () => {
    const chain = drawChain("test words", 3);
    expect(nextSecret(chain, chain[0])).toBe(chain[1]);
    expect(nextSecret(chain, chain[3])).toBeNull();
    expect(nextSecret(chain, "not-from-this-chain")).toBeNull();
  });
});

describe("the package page", () => {
  it("shows the example realm exactly as CI tests it", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync(new URL("../../jury/examples/arbiter/arbiter.gno", import.meta.url), "utf8");
    const { ARBITER } = await import("../content/arbiter");
    expect(ARBITER).toBe(source.replace(/\r\n/g, "\n"));
  });
});

describe("what the drawer does for a case", () => {
  const c = (over: object = {}) => ({ id: 9, expertsOnly: false, expertsNeeded: 0, case: { phase: "open", canDraw: true, needsAdvance: false, ...over } }) as never;
  it("draws only an open, drawable case, and only as a registered drawer", async () => {
    const { drawerAction } = await import("../lib/server/drawer");
    const none = new Set<number>();
    expect(drawerAction(c(), true, none)).toBe("draw");
    expect(drawerAction(c(), false, none)).toBeNull();
    expect(drawerAction(c({ canDraw: false }), true, none)).toBeNull();
    expect(drawerAction(c({ phase: "commit" }), true, none)).toBeNull();
    expect(drawerAction(c(), true, new Set([9]))).toBeNull();
  });
  it("advances for anyone, and waits when experts are missing", async () => {
    const { drawerAction } = await import("../lib/server/drawer");
    expect(drawerAction(c({ needsAdvance: true, phase: "commit" }), false)).toBe("advance");
    expect(drawerAction({ ...(c() as object), expertsOnly: true, expertsNeeded: 2 } as never, true, new Set())).toBe("wait-experts");
  });
});

describe("a vote is sent only from the account it was sealed for", () => {
  it("refuses when Adena switched account, and allows the same one or no expectation", async () => {
    const { assertCaller } = await import("../lib/client/caller");
    expect(() => assertCaller("g1a", "g1a")).not.toThrow();
    expect(() => assertCaller("g1a")).not.toThrow();
    expect(() => assertCaller("g1b", "g1a")).toThrow(/different account/);
  });
});

describe("paging open cases", () => {
  it("reads past the realm's 100-id cap, and stops on a short page", async () => {
    const { pageAll } = await import("../lib/chain/reads");
    const ids = Array.from({ length: 250 }, (_, i) => i + 1);
    const calls: number[] = [];
    const read = async (offset: number, limit: number) => (calls.push(offset), ids.slice(offset, offset + Math.min(limit, 100)));
    expect(await pageAll(read)).toEqual(ids);
    expect(calls).toEqual([0, 100, 200]);
    expect(await pageAll(async () => [])).toEqual([]);
  });
});

describe("the package page example", () => {
  it("imports jury/v2 and draws only through a registered drawer's hash chain", async () => {
    const { ARBITER } = await import("../content/arbiter");
    expect(ARBITER).toContain('"gno.land/p/nym-rubric001/jury/v2"');
    expect(ARBITER).not.toContain("jury/v1");
    expect(ARBITER).toContain("court.DrawWithSecret(id, secret)");
    expect(ARBITER).not.toMatch(/court\.Draw\(/);
    expect(ARBITER).not.toMatch(/Anyone may call it/);
    expect(ARBITER).toContain("only a registered drawer can draw");
  });
});

describe("judging cost", () => {
  it("prices a known model and only counts tokens for others", () => {
    const usage = { inputTokens: 1000, outputTokens: 500 };
    expect(costText("claude-opus-5-5", usage)).toBe("1000 input and 500 output tokens, about $0.0140");
    expect(costText("some-other-model", usage)).toBe("1000 input and 500 output tokens");
  });
});

describe("seed shape", () => {
  it("counts words without repeating them", () => {
    expect(seedShapeProblem(" ")).toBe("holds 0 words, not a 24-word seed phrase");
    expect(seedShapeProblem("something-else")).toBe("holds 1 word, not a 24-word seed phrase");
    expect(seedShapeProblem(Array(24).fill("word").join(" ") + "\n")).toBeNull();
  });
});

describe("the Gemini judge", () => {
  const task = () => taskInfo(fixtures.task[0]);
  const answer = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });
  const good = {
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"reason":"clearer","vote":"B"}' }] } }],
    usageMetadata: { promptTokenCount: 400, candidatesTokenCount: 30, thoughtsTokenCount: 70 },
    modelVersion: "gemini-3.8-flash",
  };

  it("sends the key in a header only and reads the verdict", async () => {
    const sent: { url: string; init: RequestInit }[] = [];
    const request = (async (url: string, init: RequestInit) => {
      sent.push({ url, init });
      return new Response(JSON.stringify(good));
    }) as typeof fetch;
    const verdict = await geminiJudge("secret-key", undefined, request)(task());
    expect(verdict).toMatchObject({ vote: 2, model: "gemini-3.8-flash", usage: { inputTokens: 400, outputTokens: 100 } });
    expect(sent[0].url).not.toContain("secret-key");
    expect(sent[0].init.headers).toMatchObject({ "x-goog-api-key": "secret-key" });
    expect(String(sent[0].init.body)).toContain('"enum":["A","B"]');
  });

  it("treats a rate limit as try-later and never repeats the key", async () => {
    const limited = answer({ error: { message: "quota for secret-key" } }, 429) as typeof fetch;
    const error = await geminiJudge("secret-key", undefined, limited)(task()).catch((e) => e);
    expect(error).toBeInstanceOf(RateLimited);
    expect(error.message).not.toContain("secret-key");
  });

  it("treats no answer in time as try-later", async () => {
    const silent = (async () => {
      throw new DOMException("aborted", "TimeoutError");
    }) as typeof fetch;
    await expect(geminiJudge("k", undefined, silent)(task())).rejects.toBeInstanceOf(RateLimited);
  });

  it("refuses a vote outside the choices", async () => {
    const odd = { ...good, candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"reason":"","vote":"C"}' }] } }] };
    await expect(geminiJudge("k", undefined, answer(odd) as typeof fetch)(task())).rejects.toThrow();
  });

  it("is on only with its key, and votes only under its own label", () => {
    expect(providers({})).toEqual([]);
    expect(providers({ GEMINI_API_KEY: "k" }).map((p) => p.family)).toEqual(["Gemini"]);
    const both = providers({ GEMINI_API_KEY: "k", ANTHROPIC_API_KEY: "k" });
    expect(providerFor("Claude Opus 5.5", both)?.family).toBe("Claude");
    expect(providerFor("Gemini 3.8 Flash", both)?.family).toBe("Gemini");
    expect(providerFor("Claude Opus 5.5", providers({ GEMINI_API_KEY: "k" }))).toBeNull();
  });
});

describe("test accounts", () => {
  it("are set aside only while they have no stake", () => {
    const base = raterInfo(fixtures.rater[0]);
    const [old] = TEST_ACCOUNTS;
    const at = (address: string, stake: number) => ({ ...base, address, juror: { ...base.juror, stake } });
    const { ranked, test } = splitTestAccounts([at(old, 0), at(old, 5), at("g1someoneelse", 0)]);
    expect(test).toHaveLength(1);
    expect(ranked.map((r) => r.juror.stake)).toEqual([5, 0]);
  });
});

describe("job errors", () => {
  it("gives the realm's reason when the chain sends one", () => {
    const err = Object.assign(new Error("unknown error: /abci.StringError"), {
      log: ["msg:0,success:false", "Data: jury: not enough eligible jurors", "stack"].join(String.fromCharCode(10)),
    });
    expect(errorText(err)).toBe("jury: not enough eligible jurors (unknown error: /abci.StringError)");
    expect(errorText(new Error("plain"))).toBe("plain");
  });
});

describe("the note where the AI judge's reasoning goes", () => {
  it("says nothing when no AI judge sat on the case, and the right thing when one did", async () => {
    const { reasoningNote } = await import("../lib/cases");
    expect(reasoningNote("final", false)).toBeNull();
    expect(reasoningNote("commit", false)).toBeNull();
    expect(reasoningNote("final", true)).toBe("The AI judge has not added its reasoning yet.");
    expect(reasoningNote("reveal", true)).toMatch(/after the count/);
  });
});
