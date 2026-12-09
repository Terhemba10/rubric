// Asking Claude. Used only when ANTHROPIC_API_KEY is set.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { answerShape, askParts, type Ask, clampBytes, type Explain, explainParts, type Part, reasonShape, SYSTEM, toVote } from "./verdict";

export const CLAUDE_DEFAULT_MODEL = "claude-opus-5-5";

const toClaude = (part: Part) =>
  "text" in part
    ? ({ type: "text", text: part.text } as const)
    : ({ type: "image", source: { type: "base64", media_type: part.image.mime as "image/jpeg" | "image/png" | "image/webp", data: part.image.data } } as const);

export type ClaudeJudge = Ask & { explain: Explain };

export function claudeJudge(apiKey: string, model = CLAUDE_DEFAULT_MODEL): ClaudeJudge {
  const client = new Anthropic({ apiKey, timeout: 40_000, maxRetries: 1 });
  const ask: Ask = async (task, images = []) => {
    const response = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      // If a safety classifier declines, let the API retry on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{ role: "user", content: askParts(task, images).map(toClaude) }],
      output_config: { effort: "medium", format: betaZodOutputFormat(answerShape(task)) },
    });
    if (response.stop_reason === "refusal") throw new Error("the model declined this task");
    const parsed = response.parsed_output;
    if (!parsed) throw new Error(`no verdict (stop reason: ${response.stop_reason})`);
    const usage = { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
    return { vote: toVote(parsed.vote), reason: parsed.reason, model: response.model, usage };
  };
  const explain: Explain = async (task, vote, images = []) => {
    const response = await client.beta.messages.parse({
      model,
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{ role: "user", content: explainParts(task, vote, images).map(toClaude) }],
      output_config: { effort: "low", format: betaZodOutputFormat(reasonShape) },
    });
    if (!response.parsed_output) throw new Error(`no reasoning (stop reason: ${response.stop_reason})`);
    return clampBytes(response.parsed_output.reason);
  };
  return Object.assign(ask, { explain });
}
