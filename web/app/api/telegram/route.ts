// Telegram delivers the bot's messages here. The secret header proves it is
// Telegram; the value was given to Telegram when the webhook was set.
import { SITE_URL } from "@/lib/config";
import { handleUpdate, update } from "@/lib/server/alerts/bot";
import { derive, same } from "@/lib/server/alerts/proof";
import { openStore } from "@/lib/server/alerts/store";
import { telegram, TelegramError } from "@/lib/server/alerts/telegram";
import { errorText } from "@/lib/server/job";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public and read-only: where Telegram sends updates and the last error it had. No secret in it.
export async function GET() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return Response.json({ error: "not set up" }, { status: 503 });
  try {
    const bot = telegram(token);
    let info = await bot.webhookInfo();
    if (info.url !== `${SITE_URL}/api/telegram`) {
      await bot.setWebhook(); // idempotent, and only when Telegram has something else on record
      info = await bot.webhookInfo();
    }
    return Response.json({ ours: info.url === `${SITE_URL}/api/telegram`, ...info }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return Response.json({ error: errorText(err) }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}

export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const opened = openStore();
  const given = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!token || !opened || !same(given, derive(token, "webhook"))) return Response.json({ error: "unauthorized" }, { status: 401 });
  const parsed = update.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: true }); // nothing we act on
  try {
    await handleUpdate(parsed.data, await opened, telegram(token), Date.now());
  } catch (err) {
    console.log(`[bot] ${errorText(err)}`);
    // A refusal from Telegram would repeat for ever; anything else is worth a retry.
    if (!(err instanceof TelegramError)) return Response.json({ error: "try again" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
