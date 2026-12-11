"use client";

import { ErrorAlert } from "./ui";
import Link from "next/link";
import { useState } from "react";
import { useAreas } from "@/lib/client/areas";
import type { RaterInfo } from "@/lib/chain/types";
import { badgeHint, DOMAINS, type DomainId, type DomainSetting } from "@/lib/domains";
import { areasArg, needsBadge } from "@/lib/front-door";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";

type Props = {
  address: string;
  settings: readonly DomainSetting[] | undefined;
  held: ReadonlySet<string>;
  rater: RaterInfo | null | undefined;
};

/**
 * The areas a rater wants to be drawn in. A registered rater on a realm that stores areas saves them on chain
 * (SetAreas): a rater who chose areas is drawn only for those, and empty means every domain. Anyone else keeps the
 * choice in this browser until they register. General needs no badge.
 */
export function AreaPicker(props: Props) {
  const onChain = !!props.rater && props.rater.level !== "";
  return onChain ? <ChainAreas {...props} /> : <LocalAreas {...props} />;
}

function Rows({ areas, toggle, settings, held, rater }: Props & { areas: DomainId[]; toggle: (id: DomainId) => void }) {
  return (
    <>
      {DOMAINS.map((d) => {
        const badge = needsBadge(settings, d.id);
        const have = held.has(d.id);
        return (
          <label key={d.id} className="small" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
            <input type="checkbox" checked={areas.includes(d.id)} onChange={() => toggle(d.id)} style={{ marginTop: 3 }} />
            <span>
              <strong>{d.label}</strong>{" "}
              {!badge ? (
                <span className="muted">{d.id === "general" ? "No CV needed, start now." : "Open to all."}</span>
              ) : have ? (
                <span className="success-text">You hold the expert badge.</span>
              ) : (
                <span className="muted">
                  Badge needed: <Link href="/quiz">pass the quiz</Link>, <Link href="/apply">apply with your experience and a few questions</Link>, or earn it.{" "}
                  {rater ? badgeHint(rater, d.id) : "Earn it with 5 counted votes at 80% agreement."}
                </span>
              )}
            </span>
          </label>
        );
      })}
    </>
  );
}

function LocalAreas(props: Props) {
  const [areas, setAreas] = useAreas(props.address);
  const toggle = (id: DomainId) => setAreas(areas.includes(id) ? areas.filter((x) => x !== id) : [...areas, id]);
  return (
    <div className="stack tight">
      <Rows {...props} areas={areas} toggle={toggle} />
      <span className="small muted">Your choice is saved in this browser until you register. Jurors are drawn at random, so choosing an area does not guarantee a job.</span>
    </div>
  );
}

function ChainAreas(props: Props) {
  const { call } = useWallet();
  const { busy, error, run } = useAction();
  // The realm stores nothing for a rater open to every domain.
  const saved = props.rater!.areas.length === 0 ? DOMAINS.map((d) => d.id) : (props.rater!.areas as DomainId[]);
  const [areas, setAreas] = useState<DomainId[]>(saved);
  const [done, setDone] = useState(false);
  const toggle = (id: DomainId) => {
    setDone(false);
    setAreas(areas.includes(id) ? areas.filter((x) => x !== id) : [...areas, id]);
  };
  return (
    <div className="stack tight">
      <Rows {...props} areas={areas} toggle={toggle} />
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={busy || areas.length === 0}
          onClick={() => run(async () => { await call("SetAreas", [areasArg(areas)]); setDone(true); })}
        >
          {busy ? "Waiting for Adena…" : "Save my areas"}
        </button>
        {done && <span className="small success-text">Saved on chain.</span>}
      </div>
      <ErrorAlert error={error} />
      <span className="small muted">You are drawn only for the areas you choose. Jurors are drawn at random, so choosing an area does not guarantee a job.</span>
    </div>
  );
}
