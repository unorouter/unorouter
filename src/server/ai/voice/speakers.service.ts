import { freeModelRace } from "@/lib/ai/chat/free-model-race";
import { stripThinkForDisplay } from "@/lib/ai/chat/think-tags";
import { safeJsonParse } from "@/lib/utils/base";
import { logger } from "@/lib/utils/logger";
import type { VoiceSpeakersBody } from "@/lib/validation/voice";
import { serverFreeModelRaceDeps } from "@/server/ai/chat/free-model-race.service";

const SYSTEM_PROMPT =
  "You attribute dialogue in a story. Each quote in the text is numbered like [1], [2]. Decide who speaks each numbered quote from the story context, including lines tagged only with he or she and lines that answer the previous one. Answer with only a JSON array of strings, one per quote in order, each exactly one of the given names or none when the speaker is not one of them.";

// One name or null per quote, in order; null for the whole reply when the
// answer cannot be used, so the caller keeps its own guess.
export async function attributeSpeakers(
  apiKey: string,
  body: VoiceSpeakersBody,
): Promise<(string | null)[] | null> {
  try {
    const race = await freeModelRace({
      systemPrompt: SYSTEM_PROMPT,
      prompt: `Names: ${JSON.stringify(body.names)}\nQuotes: ${body.quotes}\n\n${body.text}`,
      maxOutputTokens: 40 + body.quotes * 12,
      ...serverFreeModelRaceDeps(apiKey),
    });
    const raw = stripThinkForDisplay(race.text).trim();
    const json = raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1);
    const parsed = safeJsonParse<unknown>(json, null);
    if (!Array.isArray(parsed) || parsed.length !== body.quotes) return null;
    const byLower = new Map(body.names.map((n) => [n.toLowerCase(), n]));
    return parsed.map((v) =>
      typeof v === "string"
        ? (byLower.get(v.trim().toLowerCase()) ?? null)
        : null,
    );
  } catch (err) {
    logger.warn("Speaker attribution failed, keeping name matching", {
      context: "voice.speakers",
      error: String(err),
    });
    return null;
  }
}
