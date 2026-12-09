// What the bot does with a message or a button press from Telegram.
import { z } from "zod";
import { help, stopped, welcome } from "./messages";
import { digest } from "./proof";
import type { Store } from "./store";
import type { Telegram } from "./telegram";

const chat = z.object({ id: z.number(), type: z.string() });
export const update = z.object({
  message: z.object({ chat, text: z.string().optional() }).optional(),
  callback_query: z.object({ id: z.string(), data: z.string().optional(), message: z.object({ chat }).optional() }).optional(),
});
export type Update = z.infer<typeof update>;

export async function handleUpdate(u: Update, store: Store, bot: Pick<Telegram, "send" | "acknowledge">, now: number) {
  const pressed = u.callback_query;
  if (pressed) {
    if (pressed.data === "stop" && pressed.message) {
      const id = String(pressed.message.chat.id);
      const removed = await store.removeChat(id);
      await bot.send(id, stopped(removed.length));
    }
    await bot.acknowledge(pressed.id).catch(() => {}); // only clears the button's spinner
    return;
  }
  const message = u.message;
  // Alerts are personal: groups and channels are ignored.
  if (!message?.text || message.chat.type !== "private") return;
  const id = String(message.chat.id);
  const text = message.text.trim();
  if (/^\/?stop(@\w+)?$/i.test(text)) {
    await bot.send(id, stopped((await store.removeChat(id)).length));
    return;
  }
  const code = /^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{16,64})$/.exec(text)?.[1];
  if (!code) return bot.send(id, help(false));
  const address = await store.link(digest(code), id, now);
  await bot.send(id, address ? welcome(address) : help(true));
}
