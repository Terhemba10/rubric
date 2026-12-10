"use client";

import { getCaseCount, getRound, getTask } from "@/lib/chain/reads";
import { getCommitEvents } from "@/lib/chain/indexer";
import { useQuery } from "@/lib/client/useQuery";
import { IS_V2 } from "@/lib/config";
import { domainLabel, domainOf } from "@/lib/domains";
import { kindLabel } from "@/lib/format";
import { minutesText, sealRows, type SealSample, SLOW_FACTOR } from "@/lib/seal-time";
import { Loadable } from "./ui";

const LOOK_BACK = 100;

async function load(): Promise<SealSample[]> {
  const [events, count] = await Promise.all([getCommitEvents(), getCaseCount()]);
  const samples: SealSample[] = [];
  for (let id = count; id >= 1 && id > count - LOOK_BACK; id--) {
    const [task, round] = await Promise.all([getTask(id), getRound(id, 0)]);
    if (!task || !round || task.minutes <= 0) continue;
    for (const seat of round.seats) {
      const at = events.filter((e) => e.caseId === id && e.rater === seat.juror && e.height >= round.drawnAt).map((e) => e.height);
      if (!seat.committed || at.length === 0) continue;
      const blocks = Math.min(...at) - round.drawnAt;
      samples.push({ group: `${domainLabel(domainOf(task.category))} · ${kindLabel(task.kind)}`, blocks, estimateMinutes: task.minutes });
    }
  }
  return samples;
}

/** Median time from being drawn to sealing the vote, per domain and task type. Display only. */
export function SealTimes() {
  const query = useQuery("seal-times", async () => (IS_V2 ? sealRows(await load()) : []), 120_000);
  if (query.error || (query.data && query.data.length === 0)) return null;
  return (
    <section className="section" aria-label="Time from being drawn to sealing the vote">
      <h2>Time from being drawn to sealing the vote</h2>
      <p className="note" style={{ maxWidth: "none" }}>
        Median per domain and task type, shown only from 5 votes. A vote sealed after more than {SLOW_FACTOR}× the requester&apos;s estimate is left out and shown as a minimum. For information only: it never affects pay or ranking.
      </p>
      <Loadable query={query} isEmpty={(r) => !r || r.length === 0} empty={null}>
        {(rows) => (
          <table className="table">
            <thead><tr><th>Domain · task type</th><th>Median</th><th>Votes</th><th>Slower</th></tr></thead>
            <tbody>
              {(rows ?? []).map((r) => (
                <tr key={r.group}>
                  <td>{r.group}</td>
                  <td>{minutesText(r.medianMinutes)}</td>
                  <td>(from {r.votes} votes)</td>
                  <td>{r.slow > 0 ? `${r.slow} over ${Math.round(r.slowAfter)}+ min, not counted` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Loadable>
    </section>
  );
}
