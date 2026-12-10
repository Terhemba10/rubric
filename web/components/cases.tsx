"use client";

import Link from "next/link";
import { myAction, phaseEnd, type CaseView } from "@/lib/cases";
import type { Phase } from "@/lib/chain/types";
import { isRank, rankSize } from "@/lib/rank";
import { caseLabel, duration, PHASE_LABEL, shortAddress } from "@/lib/format";
import { Pill, type Tone } from "./ui";

export const PHASE_TONE: Record<Phase, Tone> = {
  open: "neutral",
  commit: "accent",
  reveal: "warning",
  appeal: "neutral",
  final: "success",
  cancelled: "neutral",
};

export function timeLeft(view: CaseView, height: number): string {
  const end = phaseEnd(view);
  if (end === null) return "—";
  return height >= end ? "Over" : duration(end - height);
}

export function CasesTable({ cases, height, address }: { cases: CaseView[]; height: number; address: string | null }) {
  return (
    <div className="card table-card" tabIndex={0} role="region" aria-label="Table, scrolls sideways on small screens">
      <table style={{ minWidth: 640 }}>
        <thead>
          <tr>
            <th>CASE</th>
            <th>TASK</th>
            <th>PHASE</th>
            <th>TIME LEFT</th>
            <th aria-label="Action" />
          </tr>
        </thead>
        <tbody>
          {cases.map((view) => {
            const { task } = view;
            const action = (address && myAction(view, address)) || "View";
            return (
              <tr key={task.id}>
                <td className="mono">{caseLabel(task.id)}</td>
                <td>
                  {task.question}
                  <div className="small muted">
                    {task.category} · {task.kind === "ab" ? "A or B" : isRank(task.kind) ? `rank ${rankSize(task.kind)}` : "score 1–5"}
                    {task.format !== "text" && ` · ${task.format}`}
                    {task.requester && <> · posted by <span className="mono">{shortAddress(task.requester)}</span></>}
                  </div>
                </td>
                <td>
                  <Pill tone={PHASE_TONE[task.case.phase]}>{task.case.phase === "open" && task.case.rounds === 0 ? "Upcoming" : PHASE_LABEL[task.case.phase]}</Pill>
                </td>
                <td className="mono">{timeLeft(view, height)}</td>
                <td className="right">
                  <Link className="button small-button" href={`/cases/${task.id}`}>
                    {action}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
