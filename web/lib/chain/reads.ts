import { GnoJSONRPCProvider } from "@gnolang/gno-js-client";
import { DENOM, REALM_PATH, RPC_URL } from "../config";
import { bool, int, list, str, type Schema } from "./decode";
import {
  badgeInfo,
  domainInfo,
  drawerInfo,
  juryConfig,
  raterInfo,
  requestInfo,
  roundInfo,
  taskInfo,
  type BadgeInfo,
  type DomainInfo,
  type DrawerInfo,
  type RaterInfo,
  type RequestInfo,
  type RequestStatus,
  type RoundInfo,
  type TaskInfo,
} from "./types";

let provider: Promise<GnoJSONRPCProvider> | undefined;

export function getProvider(): Promise<GnoJSONRPCProvider> {
  provider ??= GnoJSONRPCProvider.create(RPC_URL).catch((err) => {
    provider = undefined; // try again next time
    throw err;
  });
  return provider;
}

/** Runs a read-only expression in the Rubric realm and returns its raw results. */
export async function evaluate(expression: string): Promise<unknown[]> {
  const p = await getProvider();
  const res = await p.evaluateExpressionJSON(REALM_PATH, expression);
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
function num(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("not a whole number");
  return String(n);
}

export const getConfig = () => one("Config()", juryConfig);
export const getTask = (id: number): Promise<TaskInfo | null> => found(`Task(${num(id)})`, taskInfo);
export const getRound = (id: number, round: number): Promise<RoundInfo | null> =>
  found(`Round(${num(id)}, ${num(round)})`, roundInfo);
export const getOpenCaseIds = (offset = 0, limit = 100) => one(`OpenCases(${num(offset)}, ${num(limit)})`, list(int));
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
export async function getBadgeView(a: string): Promise<{ supported: boolean; badges: BadgeInfo[] }> {
  try {
    await getDomainSettings();
  } catch {
    return { supported: false, badges: [] };
  }
  return { supported: true, badges: await getBadgesOf(a) };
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

export type { BadgeInfo, DomainInfo, DrawerInfo };
