import {
  parseSpeakers,
  UnusableAttribution,
  speakerSystem,
  speakerMaxTokens,
  speakerPrompt,
} from "@/lib/ai/voice/speaker-attribution";
import { logger } from "@/lib/utils/logger";
import type { VoiceSpeakersBody } from "@/lib/validation/voice";
import { serverFreeModelRaceDeps } from "@/server/ai/chat/free-model-race.service";

// One name or null per quote, in order; null when no model gave a usable
// answer, so the caller keeps its own guess. The first VALID answer wins: a
// fast refusal or a list of the wrong length must not beat a slower good one.
function reasonOf(err: unknown): string {
  if (err instanceof UnusableAttribution) return err.reason;
  if (err instanceof Error) {
    const status = /\b([45]\d\d)\b/.exec(err.message)?.[1];
    return status ? `http ${status}` : err.name;
  }
  return "unknown";
}

export async function attributeSpeakers(
  apiKey: string,
  body: VoiceSpeakersBody,
): Promise<{ picks: (string | null)[] | null; reason?: string }> {
  const deps = serverFreeModelRaceDeps(apiKey, body.model ? body.group : null);
  // A chosen model may be a slow reasoning one; the free trio answers fast.
  const abort = AbortSignal.timeout(body.model ? 45_000 : 15_000);
  try {
    const models = body.model ? [body.model] : await deps.listFreeModels();
    // Unset, a thinking model like GLM can spend the whole token cap thinking
    // and answer nothing.
    const picks = await Promise.any(
      models.map((model) =>
        deps
          .generate(model, {
            systemPrompt: speakerSystem(body.system),
            prompt: speakerPrompt(body),
            maxOutputTokens: speakerMaxTokens(body),
            ...(body.model ? { reasoningEffort: "low" } : {}),
            abortSignal: abort,
          })
          .then((r) => {
            if (!r.text.trim() && r.finishReason === "length")
              throw new UnusableAttribution("out-of-tokens");
            return parseSpeakers(r.text, body);
          }),
      ),
    );
    return { picks };
  } catch (err) {
    // Categories only: a reason never carries what the model wrote.
    const reasons =
      err instanceof AggregateError
        ? err.errors.map((e) => reasonOf(e))
        : [reasonOf(err)];
    logger.warn("Speaker attribution failed, keeping name matching", {
      context: "voice.speakers",
      reasons,
      quotes: body.quotes,
      ...(body.model ? { model: body.model } : {}),
    });
    return { picks: null, reason: reasons.join(", ") };
  }
}
