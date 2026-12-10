"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { DomainId } from "../domains";
import { AREAS_KEY, loadAreas, saveAreas, DEFAULT_AREAS } from "../front-door";

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};

/** The areas this wallet chose, kept in this browser. Nothing is chosen for a wallet that is not connected. */
export function useAreas(address: string | null): [DomainId[], (areas: DomainId[]) => void] {
  const key = address ? AREAS_KEY(address) : null;
  const raw = useSyncExternalStore(
    subscribe,
    () => (key ? (window.localStorage.getItem(key) ?? "") : ""),
    () => "",
  );
  const areas = useMemo(
    () => (address ? loadAreas({ getItem: () => raw || null, setItem: () => {} }, address) : [...DEFAULT_AREAS]),
    [address, raw],
  );
  const set = useCallback(
    (next: DomainId[]) => {
      if (!address) return;
      saveAreas(window.localStorage, address, next);
      listeners.forEach((fn) => fn());
    },
    [address],
  );
  return [areas, set];
}
