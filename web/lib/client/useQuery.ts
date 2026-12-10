"use client";

import { useCallback, useEffect, useState } from "react";

export type Query<T> = { data: T | undefined; error: string | null; reload: () => void };

/** Runs `load`, retrying twice after a short pause: one dropped request to the public RPC should not show an error. */
export async function withRetry<T>(load: () => Promise<T>, pausesMs: number[] = [600, 1500]): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await load();
    } catch (err) {
      if (i >= pausesMs.length) throw err;
      await new Promise((resolve) => setTimeout(resolve, pausesMs[i]));
    }
  }
}

/**
 * Reads from the chain, and again every few seconds while the page is visible. A change of `key` is a new
 * question and clears the data; a change of `refreshOn` (the wallet's transaction counter) reads again and
 * keeps what is shown meanwhile, so a page does not blank out after every transaction.
 */
export function useQuery<T>(key: string, load: () => Promise<T>, everyMs = 12_000, refreshOn?: unknown): Query<T> {
  const [state, setState] = useState<{ key: string; data?: T; error: string | null }>({ key, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    withRetry(load).then(
      (data) => live && setState({ key, data, error: null }),
      (err: unknown) =>
        live &&
        setState((s) => ({
          key,
          data: s.key === key ? s.data : undefined,
          error: err instanceof Error ? err.message : String(err),
        })),
    );
    return () => {
      live = false;
    };
    // `load` is rebuilt every render; `key` says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick, refreshOn]);

  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && setTick((t) => t + 1), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = state.key === key;
  return { data: current ? state.data : undefined, error: current ? state.error : null, reload };
}
