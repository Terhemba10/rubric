// Asking Claude. Used only when ANTHROPIC_API_KEY is set.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { answerShape, type Ask, question, SYSTEM, toVote } from "./verdict";

export const CLAUDE_DEFAULT_MODEL = "claude-opus-5-5";

export function claudeJudge(apiKey: string, model = CLAUDE_DEFAULT_MODEL): Ask {
  const client = new Anthropic({ apiKey, timeout: 40_000, maxRetries: 1 });
  return async (task) => {
    const response = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      // If a safety classifier declines, let the API retry on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{ role: "user", content: question(task) }],
      output_config: { effort: "medium", format: betaZodOutputFormat(answerShape(task)) },
    });
    if (response.stop_reason === "refusal") throw new Error("the model declined this task");
    const parsed = response.parsed_output;
    if (!parsed) throw new Error(`no verdict (stop reason: ${response.stop_reason})`);
    const usage = { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
    return { vote: toVote(parsed.vote), reason: parsed.reason, model: response.model, usage };
  };
}
