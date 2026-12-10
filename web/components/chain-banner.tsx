"use client";

import { useSyncExternalStore } from "react";
import { pool } from "@/lib/chain/reads";

/** True while the chain cannot be read reliably (the public RPC is down, re-syncing or serving old state). */
export function useChainDown(): boolean {
  return useSyncExternalStore(
    (notify) => pool.subscribe(notify),
    () => pool.down,
    () => false,
  );
}

export function ChainBanner() {
  if (!useChainDown()) return null;
  return (
    <p className="alert warning" role="alert" style={{ margin: 0 }}>
      The Gno.land testnet server is down or re-syncing. Your votes are safe on chain — please try again in a few minutes.
    </p>
  );
}
