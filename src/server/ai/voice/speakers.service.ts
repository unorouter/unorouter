import { stripThinkForDisplay } from "@/lib/ai/chat/think-tags";
import { safeJsonParse } from "@/lib/utils/base";
import { logger } from "@/lib/utils/logger";
import type { VoiceSpeakersBody } from "@/lib/validation/voice";
import { serverFreeModelRaceDeps } from "@/server/ai/chat/free-model-race.service";

const SYSTEM_PROMPT =
  "You attribute dialogue in a story. Each quote in the text is numbered like [1], [2]. Decide who speaks each numbered quote from the story context, including lines tagged only with he or she and lines that answer the previous one. Answer with only a JSON array of strings, one per quote in order, each exactly one of the given names or none when the speaker is not one of them.";

// One name or null per quote, in order; null when no model gave a usable
// answer, so the caller keeps its own guess. The first VALID answer wins: a
// fast refusal or a list of the wrong length must not beat a slower good one.
export async function attributeSpeakers(
  apiKey: string,
  body: VoiceSpeakersBody,
): Promise<(string | null)[] | null> {
  const deps = serverFreeModelRaceDeps(apiKey);
  const byLower = new Map(body.names.map((n) => [n.toLowerCase(), n]));
  const parse = (text: string) => {
    const raw = stripThinkForDisplay(text).trim();
    const parsed = safeJsonParse<unknown>(
      raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1),
      null,
    );
    if (!Array.isArray(parsed) || parsed.length !== body.quotes)
      throw new Error("unusable attribution");
    return parsed.map((v) =>
      typeof v === "string"
        ? (byLower.get(v.trim().toLowerCase()) ?? null)
        : null,
    );
  };
  const abort = AbortSignal.timeout(15_000);
  try {
    const models = await deps.listFreeModels();
    return await Promise.any(
      models.map((model) =>
        deps
          .generate(model, {
            systemPrompt: SYSTEM_PROMPT,
            prompt: `Names: ${JSON.stringify(body.names)}\nQuotes: ${body.quotes}\n\n${body.text}`,
            maxOutputTokens: 40 + body.quotes * 12,
            abortSignal: abort,
          })
          .then((r) => parse(r.text)),
      ),
    );
  } catch (err) {
    logger.warn("Speaker attribution failed, keeping name matching", {
      context: "voice.speakers",
      error: String(err),
    });
    return null;
  }
}
