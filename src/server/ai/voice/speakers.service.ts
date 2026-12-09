import {
  parseSpeakers,
  SPEAKER_SYSTEM_PROMPT,
  speakerMaxTokens,
  speakerPrompt,
} from "@/lib/ai/voice/speaker-attribution";
import { logger } from "@/lib/utils/logger";
import type { VoiceSpeakersBody } from "@/lib/validation/voice";
import { serverFreeModelRaceDeps } from "@/server/ai/chat/free-model-race.service";

// One name or null per quote, in order; null when no model gave a usable
// answer, so the caller keeps its own guess. The first VALID answer wins: a
// fast refusal or a list of the wrong length must not beat a slower good one.
export async function attributeSpeakers(
  apiKey: string,
  body: VoiceSpeakersBody,
): Promise<(string | null)[] | null> {
  const deps = serverFreeModelRaceDeps(apiKey, body.model ? body.group : null);
  const abort = AbortSignal.timeout(15_000);
  try {
    const models = body.model ? [body.model] : await deps.listFreeModels();
    return await Promise.any(
      models.map((model) =>
        deps
          .generate(model, {
            systemPrompt: SPEAKER_SYSTEM_PROMPT,
            prompt: speakerPrompt(body),
            maxOutputTokens: speakerMaxTokens(body),
            abortSignal: abort,
          })
          .then((r) => parseSpeakers(r.text, body)),
      ),
    );
  } catch (err) {
    logger.warn("Speaker attribution failed, keeping name matching", {
      context: "voice.speakers",
      error: String(err),
      ...(body.model ? { model: body.model } : {}),
    });
    return null;
  }
}
