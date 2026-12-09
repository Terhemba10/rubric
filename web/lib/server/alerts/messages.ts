// What the bot says. Plain text only: nothing here needs escaping.
import type { RoundInfo, TaskInfo } from "../../chain/types";
import { SITE_URL } from "../../config";
import { caseLabel, roughly, shortAddress, signedGnot, voteLabel } from "../../format";
import type { Message } from "./telegram";

const STOP = { text: "Stop alerts", callback_data: "stop" } as const;

const about = (task: TaskInfo, address: string, lines: string[]): Message => ({
  text: [...lines, `Wallet ${shortAddress(address)}`].join("\n"),
  buttons: [{ text: `Open case ${caseLabel(task.id)}`, url: `${SITE_URL}/cases/${task.id}` }, STOP],
});

export const drawn = (task: TaskInfo, address: string, round: RoundInfo, height: number) =>
  about(task, address, [
    `⚖️ You were drawn for case ${caseLabel(task.id)}${round.index > 0 ? " (appeal jury)" : ""}.`,
    `Seal your vote within about ${roughly(round.commitEnd - height)}, then come back to reveal it. A seat that never reveals loses 20% of its locked stake.`,
  ]);

export const revealOpen = (task: TaskInfo, address: string, round: RoundInfo, height: number) =>
  about(task, address, [
    `🔓 Reveal is open for case ${caseLabel(task.id)}.`,
    `Reveal your sealed vote within about ${roughly(round.revealEnd - height)}. Have your salt ready. Not revealing loses 20% of your locked stake.`,
  ]);

export const revealSoon = (task: TaskInfo, address: string, round: RoundInfo, height: number) =>
  about(task, address, [
    `⏰ About ${roughly(round.revealEnd - height)} left to reveal on case ${caseLabel(task.id)}.`,
    "If you do not reveal in time you lose the 20% penalty on your locked stake.",
  ]);

/** The verdict and what this wallet's stake did, over every round it sat in. */
export function settled(task: TaskInfo, address: string, rounds: RoundInfo[]): Message {
  const seats = rounds.flatMap((r) => r.seats.filter((s) => s.juror === address));
  const delta = seats.reduce((sum, s) => sum + s.delta, 0);
  const last = seats.at(-1);
  const mine = !last
    ? ""
    : last.revealed
      ? `You voted ${voteLabel(task.kind, last.vote)}.`
      : last.committed
        ? "You sealed a vote but did not reveal it."
        : "You did not vote.";
  const verdict = task.case.ruling === 0 ? "no majority" : voteLabel(task.kind, task.case.ruling);
  return about(task, address, [
    `✅ Case ${caseLabel(task.id)} is settled. Verdict: ${verdict}.`,
    `${mine} Stake change: ${signedGnot(delta)}.`.trim(),
  ]);
}

export const welcome = (address: string): Message => ({
  text: `Alerts are on for wallet ${shortAddress(address)}. You will hear when you are drawn, when to reveal, and how a case ends. Send /stop to turn them off.`,
  buttons: [{ text: "My record", url: `${SITE_URL}/me` }, STOP],
});

export const stopped = (count: number): Message => ({
  text: count ? "Alerts are off. Your chat is no longer stored." : "No alerts were on for this chat.",
  buttons: [],
});

export const help = (expired: boolean): Message => ({
  text: expired
    ? "That link is used or has expired. Press “Connect Telegram” on your Rubric record again."
    : "To get alerts, open your Rubric record, connect Adena and press “Connect Telegram”. Send /stop to turn alerts off.",
  buttons: [{ text: "My record", url: `${SITE_URL}/me` }],
});
