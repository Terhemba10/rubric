// The accounts used for the end-to-end tests of the v1 deployment on Onyx
// (docs/transactions.md). Their records are on chain for good; the app keeps
// them off the main leaderboard so they are not mistaken for real raters.
import type { RaterInfo } from "./chain/types";

export const TEST_ACCOUNTS: ReadonlySet<string> = new Set([
  "g1dmmzzhffye0rglfz57npuj5yhf52upawjsl4pm", // e2e rater 1
  "g1pcsqq0mcuj8ndtasunuufed3pnwqaskv7pc6cs", // e2e rater 2
  "g1uufs8uwfppyms0vpjpwav50fa3xjmwlw6n5gxz", // e2e rater 3
  "g1nmqhslxlmcfp2c5lwvhttey7z5k22sh9cfrvqw", // e2e rater 4
  "g1va9w8hxjyhvetxnmgghfewcd2e4wh48mjgshlz", // e2e rater 5
  "g1xs92gh5nxtq2ngsr2ekmz3z8pcnsw5qnynhfsw", // e2e rater 6
  "g1a9f4gpwrezskp8seaxxvvvkk4dulkwljt0wzl2", // e2e rater 7
  "g1lea632zvu9zmdjuxc9g2cykh6lgx4y6fahek6n", // e2e rater 8
  "g1hv04wd45sd5yjawd2xv9ez990e84zysk6h3crp", // e2e rater 9
  "g1k4shyjh2l83csqd90xu5gf46xnltd4s9vklcw8", // e2e rater 10
  "g1es30pfmd22xfujnm25hk8qjuvgrp8eytg6mps7", // e2e test judge
  "g1x5mme3fd72yn27hytv0627upch37z5k66t2d7c", // e2e web tester
]);

/**
 * Splits a ranking, keeping its order. A test account is set aside only while
 * it has no stake: with stake it can sit on juries, so it stays in sight.
 */
export function splitTestAccounts(raters: RaterInfo[]): { ranked: RaterInfo[]; test: RaterInfo[] } {
  const aside = (r: RaterInfo) => TEST_ACCOUNTS.has(r.address) && r.juror.stake === 0;
  return { ranked: raters.filter((r) => !aside(r)), test: raters.filter(aside) };
}
