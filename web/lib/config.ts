// Where Rubric lives. Onyx testnet only: test GNOT, no real money.
export const CHAIN_ID = "onyx-1";
export const CHAIN_NAME = "Onyx testnet";
export const RPC_URL = "https://rpc.onyx.testnets.gno.land:443";
export const GNOWEB_URL = "https://onyx.testnets.gno.land";
export const REALM_PATH = "gno.land/r/nym-rubric001/rubric/v1";
export const PACKAGE_PATH = "gno.land/p/nym-rubric001/jury/v1";
export const REALM_URL = `${GNOWEB_URL}/r/nym-rubric001/rubric/v1`;
export const REPO_URL = "https://github.com/Terhemba10/rubric";
export const DENOM = "ugnot";
export const UGNOT_PER_GNOT = 1_000_000;
export const VOTE_ABSTAIN = 255;
// Gno charges this per byte a call adds to the chain; it is returned when freed.
export const STORAGE_PRICE_UGNOT = 100;
// The community Faucet Hub linked from docs.gno.land; it lists an Onyx faucet.
export const FAUCET_URL = "https://faucet.gno.land";
export const ADENA_URL = "https://adena.app";
export const SITE_URL = "https://rubric-web-rho.vercel.app";
// Opt-in alerts. The bot's token lives only in the server's environment.
export const BOT_USERNAME = "RubricAlertsBot";
