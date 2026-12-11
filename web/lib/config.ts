// Where Rubric lives. Onyx testnet only: test GNOT, no real money.
export const CHAIN_ID = "onyx-1";
export const CHAIN_NAME = "Onyx testnet";
export const RPC_URL = "https://rpc.onyx.testnets.gno.land:443";
/** Ordered list of RPC endpoints (comma-separated env). Only add endpoints verified to serve onyx-1 and to stay in sync. */
export const RPC_URL_ADENA = "https://onyx.rpc.onbloc.xyz";
/** Both Onyx endpoints: Adena's own default first (the official one has been timing out), then the official one. Set NEXT_PUBLIC_RPC_URLS (or RPC_URLS) to change the list. */
export const DEFAULT_RPC_URLS = `${RPC_URL_ADENA},${RPC_URL}`;
export const RPC_URLS_RAW = process.env.NEXT_PUBLIC_RPC_URLS || process.env.RPC_URLS || DEFAULT_RPC_URLS;
export const GNOWEB_URL = "https://onyx.testnets.gno.land";

// Which realm the app talks to. The defaults are the live v2 realm, so a deploy with no
// environment variables is still correct; a preview points the two NEXT_PUBLIC_ variables
// at another copy (for example the v2 test copy). NEXT_PUBLIC_V2=0 forces the v1 reading;
// when the flag is unset the realm path decides (see resolveRealm).
export const V1_REALM_PATH = "gno.land/r/nym-rubric001/rubric/v1";
export const V1_PACKAGE_PATH = "gno.land/p/nym-rubric001/jury/v1";
export const V2_REALM_PATH = "gno.land/r/nym-rubric001/rubric/v2";
export const V2_PACKAGE_PATH = "gno.land/p/nym-rubric001/jury/v2";

type RealmEnv = { realmPath?: string; packagePath?: string; v2?: string };

/** A v2 realm is named by the flag, or else by a path the v2 test copy or the v2 release uses. */
export function resolveRealm(env: RealmEnv) {
  const realmPath = env.realmPath?.trim() || V2_REALM_PATH;
  const packagePath = env.packagePath?.trim() || V2_PACKAGE_PATH;
  const flag = env.v2?.trim().toLowerCase();
  const v2 =
    flag === "1" || flag === "true"
      ? true
      : flag === "0" || flag === "false"
        ? false
        : /^gno\.land\/r\/[^/]+\/(rubric2|rubrictest|rubric\/v2)(\/|$)/.test(realmPath);
  return { realmPath, packagePath, v2, realmUrl: `${GNOWEB_URL}${realmPath.replace(/^gno\.land/, "")}`, packageUrl: `${GNOWEB_URL}${packagePath.replace(/^gno\.land/, "")}` };
}

// Next only inlines NEXT_PUBLIC_ variables that are written out in full.
const realm = resolveRealm({
  realmPath: process.env.NEXT_PUBLIC_REALM_PATH,
  packagePath: process.env.NEXT_PUBLIC_PACKAGE_PATH,
  v2: process.env.NEXT_PUBLIC_V2,
});
export const REALM_PATH = realm.realmPath;
export const PACKAGE_PATH = realm.packagePath;
export const REALM_URL = realm.realmUrl;
export const PACKAGE_URL = realm.packageUrl;
export const IS_V2 = realm.v2;

// v2 realm constants (jury/r/rubric2/requests.gno).
export const MIN_REWARD_UGNOT = 1_000_000;
export const DEPOSIT_UGNOT = 500_000;
export const SPAM_FEE_UGNOT = 100_000;
export const RECLAIM_BLOCKS = 70_054;
export const MAX_DRAWERS = 3;
/** What AppealSuspension must send: the reward of the review jury. */
export const APPEAL_REVIEW_UGNOT = 2_000_000;
// What the chain takes besides the money the realm holds (measured on Onyx), in ugnot.
// Posting stores the text: about 0.6 GNOT, not refunded. Approving stores the case: 0.6 to 1 GNOT.
export const POST_STORAGE_UGNOT = 600_000;
export const SMALL_TX_UGNOT = 10_000;
/** The cloud drawer wallet is topped up when it falls under this. */
export const DRAWER_LOW_UGNOT = 5_000_000;
export const REPO_URL = "https://github.com/Terhemba10/rubric";
export const DENOM = "ugnot";
export const UGNOT_PER_GNOT = 1_000_000;
export const VOTE_ABSTAIN = 255;
// Gno charges this per byte a call adds to the chain; it is returned when freed.
export const STORAGE_PRICE_UGNOT = 100;
// The community Faucet Hub linked from docs.gno.land; it lists an Onyx faucet.
export const FAUCET_URL = "https://faucet.gno.land";
export const ADENA_URL = "https://adena.app";
export const SITE_URL = "https://rubric-jury.vercel.app";
// Opt-in alerts. The bot's token lives only in the server's environment.
export const BOT_USERNAME = "RubricAlertsBot";
