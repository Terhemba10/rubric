import { GnoJSONRPCProvider } from "@gnolang/gno-js-client";
import { CHAIN_ID, DENOM, RPC_URL, RPC_URLS_RAW } from "../config";
import { currentRealm } from "./realm";
import { quizOpen, QUIZ_PAUSED_TEXT } from "../quiz-pause";
import { fetchStatus, parseUrls, RpcPool } from "./rpc";
import { bool, int, list, str, type Schema } from "./decode";
import {
  badgeInfo,
  domainInfo,
  drawerInfo,
  projectInfo,
  quizQuestion,
  quizStatus,
  shadowRow,
  suspensionInfo,
  juryConfig,
  raterInfo,
  requestInfo,
  roundInfo,
  taskInfo,
  type BadgeInfo,
  type DomainInfo,
  type DrawerInfo,
  type ProjectInfo,
  type QuizQuestion,
  type QuizStatus,
  type ShadowRow,
  type SuspensionInfo,
  type RaterInfo,
  type RequestInfo,
  type RequestStatus,
  type RoundInfo,
  type TaskInfo,
} from "./types";

const providers = new Map<string, Promise<GnoJSONRPCProvider>>();

/** The one pool every read and every server job goes through (see rpc.ts). */
export const pool = new RpcPool<GnoJSONRPCProvider>({
  urls: parseUrls(RPC_URLS_RAW, RPC_URL),
  chainId: CHAIN_ID,
  status: fetchStatus,
  reuseMs: 3000,
  provider: (url) => {
    let p = providers.get(url);
    if (!p) {
      p = GnoJSONRPCProvider.create(url);
      providers.set(url, p);
      p.catch(() => providers.delete(url));
    }
    return p;
  },
});

/** Throws ChainUnavailable unless the chain can be read right now at the newest height seen. For anything that acts. */
export const requireFreshChain = () => pool.requireFresh();

let guarded: GnoJSONRPCProvider | undefined;

/**
 * A provider whose every call is health-checked and retried by the pool. Sending a transaction is checked but never
 * repeated.
 */
export function getProvider(): Promise<GnoJSONRPCProvider> {
  guarded ??= new Proxy({} as GnoJSONRPCProvider, {
    get(_target, prop) {
      // Not a thenable, and nothing but methods is passed on.
      if (typeof prop !== "string" || prop === "then" || prop === "constructor") return undefined;
      const retry = !/^(send|broadcast)/i.test(prop);
      return (...args: unknown[]) =>
        pool.run((p) => {
          const method = (p as unknown as Record<string, unknown>)[prop];
          if (typeof method !== "function") throw new Error(`provider has no ${prop}`);
          return (method as (...a: unknown[]) => Promise<unknown>).apply(p, args);
        }, retry);
    },
  });
  return Promise.resolve(guarded);
}

/** Runs a read-only expression in the Rubric realm and returns its raw results. */
export async function evaluate(expression: string): Promise<unknown[]> {
  const p = await getProvider();
  const res = await p.evaluateExpressionJSON(currentRealm(), expression);
  if (res["@error"] !== undefined) throw new Error(`${expression}: ${res["@error"]}`);
  return res.results;
}

async function one<T>(expression: string, schema: Schema<T>): Promise<T> {
  const [first] = await evaluate(expression);
  return schema(first);
}

async function found<T>(expression: string, schema: Schema<T>): Promise<T | null> {
  const [value, ok] = await evaluate(expression);
  return bool(ok) ? schema(value) : null;
}

const ADDRESS = /^g1[02-9ac-hj-np-z]{38}$/;
export const isAddress = (s: string) => ADDRESS.test(s);

// Expressions are built only from checked values, never from free text.
function addr(a: string): string {
  if (!isAddress(a)) throw new Error("not a gno address");
  return `address("${a}")`;
}
/** A string literal built only from lower-case letters, digits and "-", the shape of a domain name. */
function text(s: string): string {
  if (!/^[a-z0-9-]{1,24}$/.test(s)) throw new Error("not a domain name");
  return `"${s}"`;
}
function num(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("not a whole number");
  return String(n);
}

export const getConfig = () => one("Config()", juryConfig);
export const getTask = (id: number): Promise<TaskInfo | null> => found(`Task(${num(id)})`, taskInfo);
export const getRound = (id: number, round: number): Promise<RoundInfo | null> =>
  found(`Round(${num(id)}, ${num(round)})`, roundInfo);
export const getOpenCaseIds = (offset = 0, limit = 100) => one(`OpenCases(${num(offset)}, ${num(limit)})`, list(int));

/** Pages through a reader that returns at most `size` ids a call, until a short page; the realm caps OpenCases at 100. */
export async function pageAll(read: (offset: number, limit: number) => Promise<number[]>, size = 100): Promise<number[]> {
  const all: number[] = [];
  for (;;) {
    const page = await read(all.length, size);
    all.push(...page);
    if (page.length < size) return all;
  }
}

/** Every open case id, not only the first 100. */
export const getAllOpenCaseIds = () => pageAll(getOpenCaseIds);
export const getCaseCount = () => one("CaseCount()", int);
export const getRater = (a: string): Promise<RaterInfo | null> => found(`Rater(${addr(a)})`, raterInfo);
export const getLeaderboard = (offset = 0, limit = 100) =>
  one(`Leaderboard(${num(offset)}, ${num(limit)})`, list(raterInfo));
export const getLeaderboardSize = () => one("LeaderboardSize()", int);

/** The whole ranking. The realm returns at most 100 raters per call. */
export async function getAllRaters() {
  const all = await getLeaderboard(0, 100);
  for (let page = all; page.length === 100; all.push(...page)) page = await getLeaderboard(all.length, 100);
  return all;
}
export const getRaterCount = () => one("RaterCount()", int);
// v1 only: the single global drawer anchor and the public draw.
export const getDrawAnchor = () => one("DrawAnchor()", str);
export const getDrawer = () => one("Drawer()", str);
export const getPublicDrawHeight = (id: number) => one(`PublicDrawHeight(${num(id)})`, int);
export const getAppealFee = async (id: number) => {
  const [fee] = await evaluate(`AppealFee(${num(id)})`);
  return int(fee);
};

export async function getHeight(): Promise<number> {
  return (await getProvider()).getBlockNumber();
}

export async function getBalance(address: string): Promise<number> {
  return (await getProvider()).getBalance(address, DENOM);
}

// ---- v2 realm only ----

export const getRequest = (id: number): Promise<RequestInfo | null> => found(`Request(${num(id)})`, requestInfo);
export const getRequestCount = () => one("RequestCount()", int);
export const getRequestForCase = (caseId: number) => one(`RequestForCase(${num(caseId)})`, int);
export const getRequests = (status: RequestStatus | "", offset = 0, limit = 50) =>
  one(`Requests("${status}", ${num(offset)}, ${num(limit)})`, list(requestInfo));
export const getModerators = () => one("Moderators()", list(str));
export const getDrawers = () => one("Drawers()", list(drawerInfo));
export const getDrawAnchorOf = (a: string) => one(`DrawAnchor(${addr(a)})`, str);
export const getOwner = () => one("Owner()", str);
export const getFeesHeld = () => one("FeesHeld()", int);
export const getPendingRewards = () => one("PendingRewards()", int);
export const getHeldDeposits = () => one("HeldDeposits()", int);

/** Every request, newest first, one page of 50 at a time. */
export async function getAllRequests(status: RequestStatus | "" = ""): Promise<RequestInfo[]> {
  const all: RequestInfo[] = [];
  for (let page = await getRequests(status, 0, 50); ; page = await getRequests(status, all.length, 50)) {
    all.push(...page);
    if (page.length < 50) return all;
  }
}

// ---- domain tracks (the realm from commit 55629c9 on) ----

export const getDomainSettings = () => one("DomainSettings()", list(domainInfo));
export const getBadgesOf = (a: string) => one(`BadgesOf(${addr(a)})`, list(badgeInfo));

/** One rater's badges, and whether the realm has domain tracks at all (an older copy has none). */
export async function getBadgeView(a: string): Promise<{
  supported: boolean;
  badges: BadgeInfo[];
  /** agreement over the last counted votes in each domain where a badge is held; empty in a realm without levels */
  windows: Record<string, { agreed: number; of: number }>;
}> {
  try {
    await getDomainSettings();
  } catch {
    return { supported: false, badges: [], windows: {} };
  }
  const badges = await getBadgesOf(a);
  const windows: Record<string, { agreed: number; of: number }> = {};
  await Promise.all(
    badges.map(async (b) => {
      try {
        windows[b.domain] = await getWindowOf(a, b.domain);
      } catch {
        // no window to show
      }
    }),
  );
  return { supported: true, badges, windows };
}

/** Badges of many raters at once. A realm without domain tracks has none, so a failed read means no badges. */
export async function getBadgesFor(addresses: string[]): Promise<Record<string, BadgeInfo[]>> {
  const out: Record<string, BadgeInfo[]> = {};
  await Promise.all(
    addresses.map(async (a) => {
      try {
        const badges = await getBadgesOf(a);
        if (badges.length > 0) out[a] = badges;
      } catch {
        // no badges to show
      }
    }),
  );
  return out;
}

// ---- projects, quiz, shadow vote, removal rule, areas (the realm from commit 1863a4a on) ----

export const getProject = (id: number): Promise<ProjectInfo | null> => found(`ProjectOf(${num(id)})`, projectInfo);
export const getProjectsOf = (a: string) => one(`ProjectsOf(${addr(a)})`, list(projectInfo));
export async function getQuizFor(a: string, domain: string) {
  if (!quizOpen(domain)) throw new Error(QUIZ_PAUSED_TEXT);
  return one(`QuizFor(${addr(a)}, ${text(domain)})`, list(quizQuestion));
}
export const getQuizStatus = (a: string, domain: string) => one(`QuizStatusOf(${addr(a)}, ${text(domain)})`, quizStatus);
export const getShadowStats = () => one("ShadowStats()", list(shadowRow));
export const getShadowJudge = () => one("ShadowJudge()", str);
export const getSuspension = (a: string): Promise<SuspensionInfo | null> => found(`SuspensionOf(${addr(a)})`, suspensionInfo);
/** The shadow vote on a case: sealed, opened, the vote once opened, and whether it matched the ruling. */
export async function getShadowOf(id: number) {
  const [committed, revealed, vote, agreed] = await evaluate(`ShadowOf(${num(id)})`);
  return { committed: bool(committed), revealed: bool(revealed), vote: int(vote), agreed: bool(agreed) };
}
export const getAreasOf = (a: string) => one(`AreasOf(${addr(a)})`, list(str));
export const getWindowOf = async (a: string, domain: string) => {
  const [agreed, of] = await evaluate(`WindowOf(${addr(a)}, ${text(domain)})`);
  return { agreed: int(agreed), of: int(of) };
};

export type { BadgeInfo, DomainInfo, DrawerInfo, ProjectInfo, QuizQuestion, QuizStatus, ShadowRow, SuspensionInfo };
