// Telegram delivers the bot's messages here. The secret header proves it is
// Telegram; the value was given to Telegram when the webhook was set.
import { handleUpdate, update } from "@/lib/server/alerts/bot";
import { derive, same } from "@/lib/server/alerts/proof";
import { openStore } from "@/lib/server/alerts/store";
import { telegram, TelegramError } from "@/lib/server/alerts/telegram";
import { errorText } from "@/lib/server/job";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
