// The few Telegram Bot API calls the alerts need. The token is part of every
// URL, so errors are rewritten here and never carry it.
import { SITE_URL } from "../../config";
import { derive } from "./proof";

export type Button = { text: string; url: string } | { text: string; callback_data: string };
export type Message = { text: string; buttons: Button[] };

export class TelegramError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export type Telegram = ReturnType<typeof telegram>;

export function telegram(token: string, request: typeof fetch = fetch) {
  const call = async (method: string, body: object) => {
    let response: Response;
    try {
      response = await request(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      throw new TelegramError(`Telegram ${method}: no answer (${err instanceof Error ? err.name : "error"})`, 0);
    }
    if (!response.ok) {
      const reply = (await response.json().catch(() => null)) as { description?: string } | null;
      const why = String(reply?.description ?? "refused").split(token).join("[token]");
      throw new TelegramError(`Telegram ${method}: ${response.status} ${why}`, response.status);
    }
  };
  return {
    send: (chat: string, message: Message) =>
      call("sendMessage", {
        chat_id: chat,
        text: message.text,
        link_preview_options: { is_disabled: true },
        reply_markup: { inline_keyboard: message.buttons.map((b) => [b]) },
      }),
    acknowledge: (id: string) => call("answerCallbackQuery", { callback_query_id: id }),
    /** Points the bot at this site. Safe to repeat. */
    setWebhook: () =>
      call("setWebhook", {
        url: `${SITE_URL}/api/telegram`,
        secret_token: derive(token, "webhook"),
        allowed_updates: ["message", "callback_query"],
      }),
  };
}
