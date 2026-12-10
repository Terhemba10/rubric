// Which realm reads and calls go to. Normally the configured one. Two ways to point somewhere else, for the practice
// (demo) realm: on the server, code run inside `inRealm` (lib/server/realm-scope.ts) uses the realm it was given, and
// that is safe with several requests at once; in the browser, the /demo page sets a client override while it is open.
import { REALM_PATH } from "../config";

type Scope = { getStore(): string | undefined };
let override: string | null = null;

/** Browser only: the /demo page points every read, call and saved salt at the practice realm while it is open. */
export const setClientRealm = (path: string | null) => {
  override = path;
};

export const currentRealm = (): string => (globalThis as { __rubricRealmScope?: Scope }).__rubricRealmScope?.getStore() ?? override ?? REALM_PATH;
