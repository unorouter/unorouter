import { Type as t, type Static } from "@sinclair/typebox/type";
import { AUTO_GROUP } from "@/lib/config/constants";

const VOICE_READ_MODES = ["all", "dialogue", "split"] as const;
export type VoiceReadMode = (typeof VOICE_READ_MODES)[number];

// s3-pro-free is Fish's fair-use free model; the others bill the account's credit.
export const FISH_MODELS = [
  "s3-pro-free",
  "s3-pro",
  "drama-3",
  "s2.1-pro",
  "s1",
] as const;
const DEFAULT_FISH_MODEL = FISH_MODELS[0];

export const MAX_TTS_TEXT = 5_000;
const voiceRef = t.String({ pattern: "^[a-f0-9]{32}$" });

// A named voice for one character in the story: a quote takes the voice of the
// listed name nearest to it in the narration.
const voiceSpeaker = t.Object({
  name: t.String({ minLength: 1, maxLength: 60 }),
  voiceId: t.String({ maxLength: 32 }),
  speed: t.Number({ minimum: 0.5, maximum: 2 }),
  volume: t.Number({ minimum: -20, maximum: 20 }),
});
export type VoiceSpeaker = Static<typeof voiceSpeaker>;
export const MAX_VOICE_SPEAKERS = 20;

export const voiceSettingsForm = t.Object({
  apiKey: t.String({ maxLength: 200, default: "" }),
  model: t.String({ maxLength: 64, default: DEFAULT_FISH_MODEL }),
  voiceId: t.String({ maxLength: 32, default: "" }),
  narratorVoiceId: t.String({ maxLength: 32, default: "" }),
  readMode: t.Union(
    VOICE_READ_MODES.map((m) => t.Literal(m)),
    { default: "all" },
  ),
  asteriskAsDialogue: t.Boolean({ default: false }),
  speed: t.Number({ minimum: 0.5, maximum: 2, default: 1 }),
  volume: t.Number({ minimum: -20, maximum: 20, default: 0 }),
  narratorSpeed: t.Number({ minimum: 0.5, maximum: 2, default: 1 }),
  narratorVolume: t.Number({ minimum: -20, maximum: 20, default: 0 }),
  voiceName: t.String({ default: "", maxLength: 60 }),
  speakerModel: t.String({ default: "", maxLength: 256 }),
  speakerGroup: t.String({ default: AUTO_GROUP, maxLength: 128 }),
  speakerPrompt: t.String({ default: "", maxLength: 50_000 }),
  speakers: t.Array(voiceSpeaker, {
    maxItems: MAX_VOICE_SPEAKERS,
    default: [],
  }),
  autoplay: t.Boolean({ default: false }),
});
export type VoiceSettingsForm = Static<typeof voiceSettingsForm>;

export const voiceSpeakersBody = t.Object({
  // The reply as it is read aloud, each quote numbered [1], [2], ...
  text: t.String({ minLength: 1, maxLength: 12_000 }),
  names: t.Array(t.String({ minLength: 1, maxLength: 60 }), {
    minItems: 1,
    maxItems: MAX_VOICE_SPEAKERS,
  }),
  quotes: t.Integer({ minimum: 1, maximum: 200 }),
  // Unset keeps the free trio.
  model: t.Optional(t.String({ maxLength: 256 })),
  group: t.Optional(t.String({ maxLength: 128 })),
  // The user's own instructions, placed before the fixed answer format.
  system: t.Optional(t.String({ maxLength: 50_000 })),
});
export type VoiceSpeakersBody = Static<typeof voiceSpeakersBody>;

export const fishTtsBody = t.Object({
  text: t.String({ minLength: 1, maxLength: MAX_TTS_TEXT }),
  model: t.Union(FISH_MODELS.map((m) => t.Literal(m))),
  referenceIds: t.Array(voiceRef, { maxItems: 8 }),
  speed: t.Number({ minimum: 0.5, maximum: 2 }),
  volume: t.Number({ minimum: -20, maximum: 20 }),
});
export type FishTtsBody = Static<typeof fishTtsBody>;

export const FISH_VOICE_LANGUAGES = [
  "en",
  "zh",
  "ja",
  "ko",
  "es",
  "fr",
  "de",
  "it",
  "pt",
  "ru",
  "ar",
  "pl",
  "nl",
] as const;
export type FishVoiceLanguage = (typeof FISH_VOICE_LANGUAGES)[number];

export const fishVoiceSearchQuery = t.Object({
  q: t.Optional(t.String({ maxLength: 100 })),
  lang: t.Optional(t.Union(FISH_VOICE_LANGUAGES.map((l) => t.Literal(l)))),
});
export type FishVoiceSearchQuery = Static<typeof fishVoiceSearchQuery>;

export type FishVoice = {
  id: string;
  title: string;
  languages: string[];
  tags: string[];
};

// Fish model ids are public, a prefix is enough to tell two voices apart.
export const shortVoiceId = (id: string | null | undefined) =>
  id ? id.slice(0, 8) : null;
