// Asking Gemini through Google's native REST API (generateContent). Google may
// use what is sent on the free tier, so only tasks that are already public on
// chain ever go here.
import { z } from "zod";
import { answerShape, askParts, type Ask, choices, clampBytes, type Explain, explainParts, type Part, RateLimited, reasonShape, SYSTEM, toVote } from "./verdict";

export const GEMINI_DEFAULT_MODEL = "gemini-3.6-flash";
const API = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 45_000;

const reply = z.object({
  candidates: z
    .array(
      z.object({
        finishReason: z.string().optional(),
        content: z
          .object({ parts: z.array(z.object({ text: z.string().optional(), thought: z.boolean().optional() })).optional() })
          .optional(),
      }),
    )
    .optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
  usageMetadata: z.object({
    promptTokenCount: z.number().default(0),
    candidatesTokenCount: z.number().default(0),
    thoughtsTokenCount: z.number().default(0),
  }),
  modelVersion: z.string().optional(),
});

function errorMessage(body: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: unknown } };
    if (typeof parsed.error?.message === "string") return parsed.error.message;
  } catch {
    // not JSON: fall through to the raw text
  }
  return body;
}

const toGemini = (part: Part) => ("text" in part ? { text: part.text } : { inlineData: { mimeType: part.image.mime, data: part.image.data } });

export type GeminiJudge = Ask & { explain: Explain };

export function geminiJudge(apiKey: string, model = GEMINI_DEFAULT_MODEL, request: typeof fetch = fetch): GeminiJudge {
  /** One generateContent call; returns the model's JSON text and what it cost. */
  const generate = async (parts: Part[], responseSchema: object) => {
    const call = request(`${API}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      // The key goes in a header, never in the URL, so it cannot end up in a log.
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: parts.map(toGemini) }],
        generationConfig: {
          maxOutputTokens: 8000,
          // Short thinking: a task is small and the whole run is time-limited.
          thinkingConfig: { thinkingLevel: "LOW" },
          responseMimeType: "application/json",
          responseSchema,
        },
        store: false,
      }),
    });
    const response = await call.catch((err) => {
      if (err instanceof Error && err.name === "TimeoutError") {
        throw new RateLimited(`Gemini did not answer within ${TIMEOUT_MS / 1000} s`);
      }
      throw err;
    });
    if (!response.ok) {
      const detail = errorMessage(await response.text()).replaceAll(apiKey, "[key]").slice(0, 200);
      // 429 is a rate limit; 503 is an overloaded model. Both pass with time.
      if (response.status === 429 || response.status === 503) {
        throw new RateLimited(`Gemini answered ${response.status}: ${detail}`);
      }
      throw new Error(`Gemini answered ${response.status}: ${detail}`);
    }
    const data = reply.parse(await response.json());
    const candidate = data.candidates?.[0];
    if (!candidate) throw new Error(`no verdict (blocked: ${data.promptFeedback?.blockReason ?? "no reason given"})`);
    if (candidate.finishReason !== "STOP") throw new Error(`no verdict (finish reason: ${candidate.finishReason})`);
    const text = (candidate.content?.parts ?? [])
      .filter((part) => !part.thought)
      .map((part) => part.text ?? "")
      .join("");
    const u = data.usageMetadata;
    // Thinking tokens are billed as output, so they count as output here.
    const usage = { inputTokens: u.promptTokenCount, outputTokens: u.candidatesTokenCount + u.thoughtsTokenCount };
    return { json: JSON.parse(text) as unknown, usage, model: data.modelVersion ?? model };
  };

  const ask: Ask = async (task, images = []) => {
    const { json, usage, model: used } = await generate(askParts(task, images), {
      type: "OBJECT",
      properties: { reason: { type: "STRING" }, vote: { type: "STRING", format: "enum", enum: choices(task) } },
      required: ["reason", "vote"],
    });
    const answer = answerShape(task).parse(json);
    return { vote: toVote(answer.vote), reason: answer.reason, model: used, usage };
  };

  const explain: Explain = async (task, vote, images = []) => {
    const { json } = await generate(explainParts(task, vote, images), {
      type: "OBJECT",
      properties: { reason: { type: "STRING" } },
      required: ["reason"],
    });
    return clampBytes(reasonShape.parse(json).reason);
  };

  return Object.assign(ask, { explain });
}
