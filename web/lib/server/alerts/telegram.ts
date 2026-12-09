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

/** The error's name, message and cause, with the token cut out. */
export function why(err: unknown, token: string): string {
  const parts: string[] = [];
  for (let e: unknown = err, i = 0; e && i < 3; e = (e as { cause?: unknown }).cause, i++) {
    const { name, message, code } = e as { name?: string; message?: string; code?: string };
    parts.push([name, code, message].filter(Boolean).join(" "));
  }
  return parts.join(" <- ").split(token).join("[token]").slice(0, 300);
}

export type Telegram = ReturnType<typeof telegram>;

export function telegram(token: string, request: typeof fetch = fetch) {
  const call = async (method: string, body: object) => {
    let response: Response | undefined;
    let failure: unknown;
    // A cold server can fail its first connection; one more try costs nothing.
    for (let attempt = 0; attempt < 2 && !response; attempt++) {
      try {
        response = await request(`https://api.telegram.org/bot${token}/${method}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15_000),
        });
      } catch (err) {
        failure = err;
      }
    }
    if (!response) throw new TelegramError(`Telegram ${method}: no answer (${why(failure, token)})`, 0);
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
    /** What Telegram has on record for the webhook: our URL and its last error. */
    webhookInfo: async () => {
      let response: Response;
      try {
        response = await request(`https://api.telegram.org/bot${token}/getWebhookInfo`, { signal: AbortSignal.timeout(10_000) });
      } catch (err) {
        throw new TelegramError(`Telegram getWebhookInfo: no answer (${why(err, token)})`, 0);
      }
      const reply = (await response.json().catch(() => null)) as { ok?: boolean; result?: Record<string, unknown> } | null;
      if (!reply?.ok || !reply.result) throw new TelegramError(`Telegram getWebhookInfo: ${response.status}`, response.status);
      const { url, pending_update_count, last_error_date, last_error_message, has_custom_certificate } = reply.result;
      return { url, pending_update_count, last_error_date, last_error_message, has_custom_certificate };
    },
    /** Points the bot at this site. Safe to repeat. */
    setWebhook: () =>
      call("setWebhook", {
        url: `${SITE_URL}/api/telegram`,
        secret_token: derive(token, "webhook"),
        allowed_updates: ["message", "callback_query"],
      }),
  };
}
