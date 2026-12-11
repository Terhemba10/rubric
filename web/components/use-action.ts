"use client";

import { useState } from "react";
import { describeThrown } from "@/lib/wallet-errors";

/** Runs one wallet action at a time and keeps what went wrong. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(describeThrown(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, setError };
}
