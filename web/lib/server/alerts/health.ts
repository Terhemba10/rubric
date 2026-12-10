import { SITE_URL } from "../../config";

/** What the public may see of the webhook: whether it points here and whether Telegram is happy with it. No error text, no counts. */
export function publicHealth(info: { url?: unknown; last_error_date?: unknown }) {
  return { ours: info.url === `${SITE_URL}/api/telegram`, healthy: !info.last_error_date };
}
