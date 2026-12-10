// Runs server code against another realm (the practice realm) without touching what other requests see.
import { AsyncLocalStorage } from "node:async_hooks";

const scope = new AsyncLocalStorage<string>();
(globalThis as { __rubricRealmScope?: AsyncLocalStorage<string> }).__rubricRealmScope = scope;

export const inRealm = <T>(path: string, fn: () => Promise<T>): Promise<T> => scope.run(path, fn);
