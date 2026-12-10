import { stripThinkForDisplay } from "@/lib/ai/chat/think-tags";
import { safeJsonParse } from "@/lib/utils/base";
import type { VoiceSpeakersBody } from "@/lib/validation/voice";

export const SPEAKER_SYSTEM_PROMPT =
  "You attribute dialogue in a story. Each quote in the text is numbered like [1], [2]. Decide who speaks each numbered quote from the story context, including lines tagged only with he or she and lines that answer the previous one. A name inside a quote is usually the person being spoken to, not the speaker. A quote numbered like [3 thought] is a character's unspoken inner thought, most often from the character whose point of view the narration follows. Answer with only a JSON array of strings, one per quote in order, each exactly one of the given names or none when the speaker is not one of them.";

// The user's text first, so a jailbreak sets the frame, and the fixed answer
// format last, so nothing in it can change what comes back.
export const speakerSystem = (custom?: string) =>
  custom?.trim()
    ? `${custom.trim()}\n\n${SPEAKER_SYSTEM_PROMPT}`
    : SPEAKER_SYSTEM_PROMPT;

export const speakerPrompt = (body: VoiceSpeakersBody) =>
  `Names: ${JSON.stringify(body.names)}\nQuotes: ${body.quotes}\n\n${body.text}`;

// Reasoning models spend most of this thinking before the list; a tight cap
// cut them off before it and every answer came back unusable.
export const speakerMaxTokens = (body: VoiceSpeakersBody) =>
  2000 + body.quotes * 12;

export class UnusableAttribution extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

// Throws on anything but a list of the right length, so a refusal never
// counts as an answer.
export function parseSpeakers(
  text: string,
  body: VoiceSpeakersBody,
): (string | null)[] {
  const raw = stripThinkForDisplay(text).trim();
  const parsed = safeJsonParse<unknown>(
    raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1),
    null,
  );
  if (!Array.isArray(parsed))
    throw new UnusableAttribution(raw ? "not-json" : "empty");
  if (parsed.length !== body.quotes)
    throw new UnusableAttribution(
      `wrong-length ${parsed.length}/${body.quotes}`,
    );
  const byLower = new Map(body.names.map((n) => [n.toLowerCase(), n]));
  return parsed.map((v) =>
    typeof v === "string"
      ? (byLower.get(v.trim().toLowerCase()) ?? null)
      : null,
  );
}
