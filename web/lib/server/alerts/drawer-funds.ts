// Tells the realm owner when the cloud drawer's wallet is running low, so a jury is never left
// undrawn for want of gas. At most one alert per 24 hours, remembered in the alerts store.
import { DRAWER_LOW_UGNOT, FAUCET_URL } from "../../config";
import { gnot } from "../../format";
import type { Log } from "../job";
import type { Store } from "./store";
import type { Telegram } from "./telegram";

const DAY_MS = 24 * 60 * 60 * 1000;

export type DrawerFunds = { address: string; balance: number; owner: string; now: number };

export async function alertLowDrawer(store: Store | null, bot: Pick<Telegram, "send"> | null, funds: DrawerFunds, log: Log): Promise<void> {
  if (funds.balance >= DRAWER_LOW_UGNOT) return;
  const text = `Rubric drawer wallet is low: ${gnot(funds.balance)}. Fund address ${funds.address} (testnet faucet).`;
  log("drawer", text);
  if (!store || !bot) return; // no alerts configured: the log line is all there is
  // Only the owner's own linked wallet is told. One bucket per 24 hours, kept as the "round".
  const bucket = Math.floor(funds.now / DAY_MS);
  for (const to of await store.subscribers()) {
    if (to.address !== funds.owner) continue;
    if (!(await store.claim(to.address, 0, bucket, "drawer-low"))) continue;
    try {
      await bot.send(to.chat, { text, buttons: [{ text: "Open the faucet", url: FAUCET_URL }] });
      log("alerts", "drawer wallet alert sent");
    } catch (err) {
      await store.release(to.address, 0, bucket, "drawer-low");
      throw err;
    }
  }
}
