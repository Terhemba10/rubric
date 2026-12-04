// Decoding is checked against real answers recorded from the realm on Onyx.
import { describe, expect, it } from "vitest";
import { bool, DecodeError, int, list, str } from "../lib/chain/decode";
import { juryConfig, raterInfo, roundInfo, taskInfo } from "../lib/chain/types";
import { drawChain, nextSecret } from "../lib/server/draw-chain";
import { candidateVotes, commitHash, saltFor } from "../lib/server/judge";
import { costText, question, toVote } from "../lib/server/verdict";
import { seedShapeProblem } from "../lib/server/job";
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
