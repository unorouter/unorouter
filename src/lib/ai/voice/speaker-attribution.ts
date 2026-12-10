import { stripThinkForDisplay } from "@/lib/ai/chat/think-tags";
import { rec, safeJsonParse } from "@/lib/utils/base";
import type { VoiceSpeakersBody } from "@/lib/validation/voice";

export const SPEAKER_SYSTEM_PROMPT =
  'You attribute dialogue in a story. Each quote in the text is numbered like [1], [2]. Decide who speaks each numbered quote from the story context, including lines tagged only with he or she and lines that answer the previous one. A name inside a quote is usually the person being spoken to, not the speaker. A quote numbered like [3 thought] is a character\'s unspoken inner thought, most often from the character whose point of view the narration follows. Answer with only a JSON object that maps every quote number to exactly one of the given names, or to none when the speaker is not one of them, like {"1":"Name","2":"none"}.';

// The user's text first, so a jailbreak sets the frame, and the fixed answer
// format last, so nothing in it can change what comes back.
export const speakerSystem = (custom?: string) =>
  custom?.trim()
    ? `${custom.trim()}\n\n${SPEAKER_SYSTEM_PROMPT}`
    : SPEAKER_SYSTEM_PROMPT;

export const speakerPrompt = (body: VoiceSpeakersBody) =>
  `Names: ${JSON.stringify(body.names)}\nQuotes: ${body.quotes}\n\n${body.text}`;

// Reasoning models spend most of this thinking before the answer; a tight cap
// left GLM with no answer text at all.
export const speakerMaxTokens = (body: VoiceSpeakersBody) =>
  4000 + body.quotes * 16;

export class UnusableAttribution extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

// Numbered answers keep each pick on its own quote, so one extra or missing
// entry costs that quote instead of the whole reply (GLM sent 60 for 59). A
// plain list is still taken when its length matches. Throws when nothing in
// the answer names a quote, so a refusal never counts as an answer.
export function parseSpeakers(
  text: string,
  body: VoiceSpeakersBody,
): (string | null)[] {
  const raw = stripThinkForDisplay(text).trim();
  const byLower = new Map(body.names.map((n) => [n.toLowerCase(), n]));
  const name = (v: unknown) =>
    typeof v === "string"
      ? (byLower.get(v.trim().toLowerCase()) ?? null)
      : null;
  const object = rec(
    safeJsonParse<unknown>(
      raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1),
      null,
    ),
  );
  if (object) {
    const picks = Array.from({ length: body.quotes }, (_, i) =>
      name(object[String(i + 1)]),
    );
    if (Object.keys(object).some((k) => /^\d+$/.test(k))) return picks;
  }
  const list = safeJsonParse<unknown>(
    raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1),
    null,
  );
  if (Array.isArray(list)) {
    if (list.length !== body.quotes)
      throw new UnusableAttribution(
        `wrong-length ${list.length}/${body.quotes}`,
      );
    return list.map(name);
  }
  throw new UnusableAttribution(raw ? "not-json" : "empty");
}
