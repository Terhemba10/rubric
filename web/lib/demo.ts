// The practice ("demo") realm: shortened timers, bot accounts, made-up tasks. Practice results never touch the main
// Leaderboard because they live in a different realm. This file holds the pure rules; the bots are in lib/server/demo.
import type { TaskInfo } from "./chain/types";
import { REALM_PATH } from "./config";

/** Public addresses of the bots. The server refuses to use a seed phrase that does not derive its address. */
export const DEMO_BOTS = {
  poster: "g1g5n8e5x79wy4s5z50822anz7npwwp3cfe8l9rh",
  approver: "g12j2exnc5d3c4n029qhlftl5dgc2ex6yw9j9s3z",
  rater1: "g1yxg6z2cl3hz0k8wnv5sss4t0xa0u7scwmjhwk0",
  rater2: "g1r7szun0u9a2fr4m5jt99m8qzmjqr55scgptqwd",
  drawer: "g1s0k468jux8gxdlaul5sdvkndrcwczk404wfprj",
} as const;
export type BotName = keyof typeof DEMO_BOTS;

export const DEMO_ENV = {
  realm: "DEMO_REALM_PATH",
  pkg: "DEMO_PACKAGE_PATH",
  poster: "DEMO_POSTER_MNEMONIC",
  approver: "DEMO_APPROVER_MNEMONIC",
  rater1: "DEMO_RATER1_MNEMONIC",
  rater2: "DEMO_RATER2_MNEMONIC",
  drawer: "DEMO_DRAWER_MNEMONIC",
  secret: "DEMO_SIGNING_SECRET",
} as const;

export const REALM_RE = /^gno\.land\/r\/[a-z0-9_-]+\/[a-z0-9_]+(\/[a-z0-9_]+)*$/;
/** A well-formed realm path that is not the main realm: the practice realm can never be the real one. */
export const isRealmPath = (s: string | undefined): s is string => !!s && REALM_RE.test(s) && s !== REALM_PATH;

export const PER_WALLET_MS = 30 * 60_000;
export const PER_DAY = 20;
const DAY_MS = 24 * 60 * 60_000;
export const PRACTICE_MINUTES = 3;
/** Shortened timers on the practice realm, in blocks (about 3.65 s each). */
export const DEMO_TIMERS = { commit: 120, reveal: 90, appeal: 20, draw: 120, activation: 20 } as const;

export type Limit = { ok: true } | { ok: false; why: "wallet" | "day"; retryAfterMs: number };

/** One practice case per wallet per 30 minutes, at most 20 a day over all wallets. `taken` is every request in the last day. */
export function checkLimits(taken: readonly { address: string; at: number }[], address: string, now: number): Limit {
  const recent = taken.filter((t) => now - t.at < DAY_MS);
  const mine = recent.filter((t) => t.address === address).reduce((m, t) => Math.max(m, t.at), 0);
  if (mine && now - mine < PER_WALLET_MS) return { ok: false, why: "wallet", retryAfterMs: PER_WALLET_MS - (now - mine) };
  if (recent.length >= PER_DAY) {
    const oldest = recent.reduce((m, t) => Math.min(m, t.at), Infinity);
    return { ok: false, why: "day", retryAfterMs: DAY_MS - (now - oldest) };
  }
  return { ok: true };
}

export type Practice = { question: string; prompt: string; a: string; b: string; better: 1 | 2; rubric: string };

/** Made-up practice tasks. No real people, patients or documents. `better` is what the test raters vote. */
export const PRACTICE: readonly Practice[] = [
  {
    question: "Practice: which reply explains it more clearly?",
    prompt: "Explain to a friend, in one or two sentences, what a password manager does.",
    a: "It stores all your passwords in one locked place, so you only remember one strong password and it fills in the rest for you.",
    b: "A password manager is a program related to credentials, which are managed in a vault using methods of encryption.",
    better: 1,
    rubric: "Pick the reply a friend with no technical background would understand better. Plain words win.",
  },
  {
    question: "Practice: which answer is more accurate?",
    prompt: "What is the capital of Australia?",
    a: "The capital of Australia is Sydney, its largest city.",
    b: "The capital of Australia is Canberra, which is not its largest city.",
    better: 2,
    rubric: "Pick the answer that is factually correct.",
  },
  {
    question: "Practice: which summary is better?",
    prompt: "Summarise in one sentence: 'The library will close one hour early on Fridays in July because of staff holidays, and will open as usual on every other day.'",
    a: "In July the library closes an hour early on Fridays, and keeps its normal hours on other days.",
    b: "The library has staff and holidays and closes sometimes in the summer.",
    better: 1,
    rubric: "Pick the summary that keeps the important facts and stays short.",
  },
  {
    question: "Practice: which reply is more polite and helpful?",
    prompt: "A customer writes: 'My parcel is two days late.' Reply as a support agent.",
    a: "That's not our problem, check the tracking page yourself.",
    b: "I'm sorry your parcel is late. I can look into it now. Could you share the order number so I can check where it is?",
    better: 2,
    rubric: "Pick the reply a good support agent would send: polite, and moving the problem forward.",
  },
];

/** What a test rater votes: the known better answer for our own tasks, otherwise a split decided by the question. */
export function testVote(task: Pick<TaskInfo, "question" | "kind" | "case">, who: "rater1" | "rater2"): number {
  const known = PRACTICE.find((p) => p.question === task.question);
  if (known && task.kind === "ab") return known.better;
  let h = who === "rater1" ? 7 : 13;
  for (const ch of task.question) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return task.kind === "ab" ? (h % 2) + 1 : (h % 5) + 1;
}

export type Request = { status: string; hidden: boolean; reward: number; task: Pick<TaskInfo, "category" | "format" | "kind" | "minutes" | "imageAURL" | "imageBURL"> };

/**
 * Auto-approval scope. Only on the practice realm, only plain-text general tasks. Never on the main realm, never
 * images, never another domain, never ranking, and never a long estimate.
 */
export function shouldAutoApprove(realm: string, demoRealm: string | undefined, r: Request): boolean {
  if (!isRealmPath(demoRealm) || realm !== demoRealm) return false;
  const t = r.task;
  return r.status === "pending" && !r.hidden && t.category === "general" && (t.format === "text" || t.format === "chat") && (t.kind === "ab" || t.kind === "score") && !t.imageAURL && !t.imageBURL && t.minutes <= 10;
}

export function pickPractice(seed: number): Practice {
  return PRACTICE[Math.abs(Math.floor(seed)) % PRACTICE.length];
}

export const waitText = (ms: number) => {
  const m = Math.ceil(ms / 60_000);
  return m >= 60 ? `about ${Math.ceil(m / 60)} hours` : `${m} minute${m === 1 ? "" : "s"}`;
};
