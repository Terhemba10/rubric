"use client";

import type { RaterInfo } from "@/lib/chain/types";
import { PROGRESS_STEPS, walletProgress } from "@/lib/front-door";

/** Wallet connected → Staked → Active → Drawn → Paid, for one wallet. */
export function WalletProgress({ address, rater }: { address: string | null; rater: RaterInfo | null | undefined }) {
  const done = walletProgress(address, rater);
  return (
    <ol className="phases" aria-label="Your progress">
      {PROGRESS_STEPS.map((label, i) => (
        <li key={label} className={i === done ? "now" : i < done ? "done" : ""} aria-current={i === done ? "step" : undefined}>
          {`${i + 1} · ${label}`}
        </li>
      ))}
    </ol>
  );
}
