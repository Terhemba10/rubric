// One pass over everyone who asked for alerts: work out what is due from the
// chain, send each alert once, and forget a case when its result has gone out.
import type { RaterInfo, RoundInfo, TaskInfo } from "../../chain/types";
import { SECONDS_PER_BLOCK } from "../../format";
import { errorText, type Log } from "../job";
import { drawn, revealOpen, revealSoon, settled } from "./messages";
import type { Kind, Store, Subscriber } from "./store";
import { type Message, type Telegram, TelegramError } from "./telegram";

export const SOON_BLOCKS = Math.ceil((30 * 60) / SECONDS_PER_BLOCK);

export type Chain = {
  getRater(address: string): Promise<RaterInfo | null>;
  getTask(id: number): Promise<TaskInfo | null>;
  getRound(id: number, round: number): Promise<RoundInfo | null>;
  getHeight(): Promise<number>;
  /** How many cases exist; optional so a chain without it still works. */
  getCaseCount?(): Promise<number>;
};

/** How many of the newest cases are checked for every wallet, so a result is found even if its case was never watched. */
export const RECENT_CASES = 10;

export async function runAlerts(store: Store, bot: Pick<Telegram, "send">, chain: Chain, log: Log): Promise<void> {
  const subscribers = await store.subscribers();
  if (subscribers.length === 0) return;
  const height = await chain.getHeight();
  let count = 0;
  // One read per case and run, shared by every subscriber.
  const taskReads = new Map<number, Promise<TaskInfo | null>>();
  const roundReads = new Map<string, Promise<RoundInfo | null>>();
  const getTask = (id: number) => {
    if (!taskReads.has(id)) taskReads.set(id, chain.getTask(id));
    return taskReads.get(id)!;
  };
  const getRound = (id: number, i: number) => {
    const key = `${id}:${i}`;
    if (!roundReads.has(key)) roundReads.set(key, chain.getRound(id, i));
    return roundReads.get(key)!;
  };
  // A failed count only skips the recent-case sweep this run; the next run catches up.
  const total = chain.getCaseCount ? await chain.getCaseCount().catch(() => 0) : 0;

  const once = async (to: Subscriber, caseId: number, round: number, kind: Kind, message: () => Message) => {
    if (!(await store.claim(to.address, caseId, round, kind))) return;
    try {
      await bot.send(to.chat, message());
      count++;
    } catch (err) {
      await store.release(to.address, caseId, round, kind);
      throw err;
    }
  };

  const check = async (to: Subscriber, id: number) => {
    const task = await getTask(id);
    if (!task) return;
    const { phase, rounds } = task.case;
    if (phase === "cancelled") return store.unwatch(to.address, id);
    if (rounds === 0) return;
    if (phase === "final") {
      const all: RoundInfo[] = [];
      for (let i = 0; i < rounds; i++) {
        const r = await getRound(id, i);
        if (r) all.push(r);
      }
      if (all.some((r) => r.seats.some((s) => s.juror === to.address))) {
        await once(to, id, rounds - 1, "settled", () => settled(task, to.address, all));
      }
      return store.unwatch(to.address, id);
    }
    const round = await getRound(id, rounds - 1);
    const seat = round?.seats.find((s) => s.juror === to.address);
    if (!round || !seat) return;
    await store.watch(to.address, id);
    if (phase === "commit" && !seat.committed) {
      await once(to, id, round.index, "drawn", () => drawn(task, to.address, round, height));
    } else if (phase === "reveal" && seat.committed && !seat.revealed) {
      if (round.revealEnd - height <= SOON_BLOCKS) {
        // Too late for the gentle one: only the warning goes out.
        await store.claim(to.address, id, round.index, "reveal");
        await once(to, id, round.index, "reveal-soon", () => revealSoon(task, to.address, round, height));
      } else {
        await once(to, id, round.index, "reveal", () => revealOpen(task, to.address, round, height));
      }
    }
  };

  for (const to of subscribers) {
    try {
      const rater = await chain.getRater(to.address);
      const cases = new Set([...(rater?.juror.activeCases ?? []), ...(await store.watching(to.address))]);
      // Alerts follow the case state, not the moment a run happened to see it: the newest cases whose result
      // was not sent yet are checked too, so an alert missed while the chain was unreadable goes out later.
      const done = await store.settledCases(to.address);
      for (let id = total; id > 0 && id > total - RECENT_CASES; id--) if (!done.has(id)) cases.add(id);
      for (const id of cases) await check(to, id);
    } catch (err) {
      // The bot was blocked or the chat is gone: stop keeping it.
      if (err instanceof TelegramError && err.status === 403) await store.remove(to.address);
      // Never name the chat in a log.
      else log("alerts", errorText(err));
    }
  }
  if (count) log("alerts", `${count} sent`);
}
