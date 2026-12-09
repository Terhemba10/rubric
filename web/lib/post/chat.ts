// A chat task's prompt is the conversation, one turn per line: "user: ..." or
// "assistant: ...". The realm stores it as that text and checks only that it starts with "user:".
export type Turn = { role: "user" | "assistant"; text: string };

const LINE = /^(user|assistant):[ \t]?(.*)$/;

/** Reads the stored text into turns. A line that starts no turn continues the one before it. */
export function parseChat(prompt: string): Turn[] {
  const turns: Turn[] = [];
  for (const line of prompt.replace(/\r\n?/g, "\n").split("\n")) {
    const m = LINE.exec(line);
    if (m) turns.push({ role: m[1] as Turn["role"], text: m[2] });
    else if (turns.length > 0 && line.trim() !== "") turns[turns.length - 1].text += `\n${line}`;
  }
  return turns;
}

/** Writes turns as the realm wants them. A turn is one line, so line breaks inside it become spaces. */
export function formatChat(turns: Turn[]): string {
  return turns
    .map((t) => ({ role: t.role, text: t.text.replace(/\s*\n\s*/g, " ").trim() }))
    .filter((t) => t.text !== "")
    .map((t) => `${t.role}: ${t.text}`)
    .join("\n");
}
