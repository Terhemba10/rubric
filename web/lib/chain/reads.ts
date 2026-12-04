import { GnoJSONRPCProvider } from "@gnolang/gno-js-client";
import { DENOM, REALM_PATH, RPC_URL } from "../config";
import { bool, int, list, str, type Schema } from "./decode";
import { juryConfig, raterInfo, roundInfo, taskInfo, type RaterInfo, type RoundInfo, type TaskInfo } from "./types";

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
