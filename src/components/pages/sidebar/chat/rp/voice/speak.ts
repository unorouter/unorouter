"use client";

import { stripThinkBlocks } from "@/lib/ai/chat/think-tags";
import type { VoiceSettingsRow } from "@/lib/db/schema/rows";
import {
  FISH_MODELS,
  MAX_TTS_TEXT,
  shortVoiceId,
  type FishTtsBody,
  type VoiceSpeakersBody,
} from "@/lib/validation/voice";
import { msg } from "@/lib/config/constants";
import { chatStore } from "@/store/chat-store";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { atom } from "jotai";
import { rpc } from "@/lib/rpc";
import { handleElysia, rec, recArr } from "@/lib/utils/base";
import { isCustomModelId } from "@/lib/ai/chat/custom-provider-id";
import {
  providerFetch,
  resolveCustomModel,
} from "@/components/pages/sidebar/chat/runtime/transport/provider-fetch";
import {
  parseSpeakers,
  UnusableAttribution,
  speakerSystem,
  speakerMaxTokens,
  speakerPrompt,
} from "@/lib/ai/voice/speaker-attribution";

const QUOTE_RE =
  /"[^"\n]+"|\u201c[^\u201d\n]+\u201d|\u201e[^\u201c\n]+\u201c|\u00ab[^\u00bb\n]+\u00bb|\u300c[^\u300d\n]+\u300d/g;

// What a reader would say aloud: no reasoning, code, markup, links or images.
function speechText(raw: string, model: string): string {
  const text = stripThinkBlocks(raw)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_`#~|>]+/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return SPELLS_CAPS.has(model) ? text.replace(CAPS_RUN_RE, unshout) : text;
}

// These read capitals as shouting or spell them out, the s3 and drama models
// read them right. A lone word of three letters or fewer stays, since that is
// usually an acronym (OK, FBI).
const SPELLS_CAPS = new Set(["s2.1-pro", "s1"]);
const CAPS_RUN_RE =
  /\b[A-Z]{2,}(?:['\u2019][A-Z]+)?\b(?:[^\S\n]+[A-Z]+(?:['\u2019][A-Z]+)?\b)*/g;

function unshout(run: string, offset: number, all: string): string {
  if (!/\s/.test(run) && run.length <= 3) return run;
  const lower = run.toLowerCase().replace(/\bi\b/g, "I");
  const starts = /(^|[.!?\n"\u201c\u00ab])[^\S\n]*$/.test(all.slice(0, offset));
  return starts ? lower[0]!.toUpperCase() + lower.slice(1) : lower;
}

// Single asterisks only: **bold** stays narration.
const ASTERISK_RE = /(?<![*\w])\*(?!\*)([^*\n]+?)\*(?![*\w])/g;

type Segment = { quoted: boolean; text: string };

function segments(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(QUOTE_RE)) {
    const before = text.slice(last, m.index).trim();
    if (before) out.push({ quoted: false, text: before });
    out.push({ quoted: true, text: m[0] });
    last = m.index + m[0].length;
  }
  const rest = text.slice(last).trim();
  if (rest) out.push({ quoted: false, text: rest });
  return out;
}

// A reply longer than one request plays as several clips, cut at a sentence
// end where one fits, so nothing past the request limit is dropped.
function chunks(text: string): string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest.length > MAX_TTS_TEXT) {
    const head = rest.slice(0, MAX_TTS_TEXT);
    const sentence = Math.max(
      head.lastIndexOf("\n"),
      ...[". ", "! ", "? ", "\u201d ", '" '].map((p) => {
        const at = head.lastIndexOf(p);
        return at === -1 ? -1 : at + p.length - 1;
      }),
    );
    const cut =
      sentence > MAX_TTS_TEXT / 2
        ? sentence + 1
        : head.lastIndexOf(" ") > 0
          ? head.lastIndexOf(" ")
          : MAX_TTS_TEXT;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

const isFishModel = (m: string): m is FishTtsBody["model"] =>
  FISH_MODELS.some((x) => x === m);

type Voice = { ref: string | null; speed: number; volume: number };
type NamedVoice = Voice & { name: string; re: RegExp };

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The speaker of a quote is the listed name nearest to it: first in the
// narration right after it ("..." Rem said), then right before it.
function speakerOf(
  segs: Segment[],
  i: number,
  named: NamedVoice[],
): NamedVoice | undefined {
  const after = segs[i + 1];
  if (after && !after.quoted) {
    const head = after.text.slice(0, 80);
    let best: { at: number; v: NamedVoice } | undefined;
    for (const v of named) {
      const at = head.search(v.re);
      if (at !== -1 && (!best || at < best.at)) best = { at, v };
    }
    if (best) return best.v;
  }
  const before = segs[i - 1];
  if (before && !before.quoted) {
    const tail = before.text.slice(-120);
    let best: { at: number; v: NamedVoice } | undefined;
    for (const v of named) {
      const hits = [...tail.matchAll(new RegExp(v.re.source, "giu"))];
      const at = hits.at(-1)?.index;
      if (at !== undefined && (!best || at > best.at)) best = { at, v };
    }
    if (best) return best.v;
  }
  return undefined;
}

// Split mode sends one request per run of a voice and joins the audio. Fish's
// in-request speaker tags drift and read lines in the wrong voice.
const readableText = (settings: VoiceSettingsRow, rawText: string) =>
  speechText(
    settings.asteriskAsDialogue
      ? rawText.replace(ASTERISK_RE, "\u201c$1\u201d")
      : rawText,
    settings.model,
  );

// A named default voice is one more speaker, so its character is picked out
// like the added ones instead of only catching the lines nobody claimed.
const namedSpeakers = (settings: VoiceSettingsRow) =>
  [
    ...(settings.voiceName?.trim() && settings.voiceId
      ? [
          {
            name: settings.voiceName,
            voiceId: settings.voiceId,
            speed: settings.speed,
            volume: settings.volume,
          },
        ]
      : []),
    ...(settings.speakers ?? []),
  ].filter((sp) => sp.name.trim() && sp.voiceId);

// `attributed` holds a model's pick of speaker per quote, in quote order; a
// quote it left out falls back to the nearest listed name.
function buildTtsBodies(
  settings: VoiceSettingsRow,
  rawText: string,
  characterVoiceId: string | null,
  attributed?: (string | null)[],
  // Filled with where each quote's voice came from, for the debug log only.
  trace?: string[],
): FishTtsBody[] {
  const text = readableText(settings, rawText);
  const voice = characterVoiceId || settings.voiceId || null;
  const narrator = settings.narratorVoiceId || null;
  const segs = segments(text);
  const model = isFishModel(settings.model) ? settings.model : FISH_MODELS[0];
  const dialogue: Voice = {
    ref: voice,
    speed: settings.speed,
    volume: settings.volume,
  };
  const narration: Voice = {
    ref: narrator ?? voice,
    speed: narrator ? settings.narratorSpeed : settings.speed,
    volume: narrator ? settings.narratorVolume : settings.volume,
  };
  const named: NamedVoice[] = namedSpeakers(settings).map((sp) => ({
    name: sp.name.trim().toLowerCase(),
    ref: sp.voiceId,
    speed: sp.speed,
    volume: sp.volume,
    re: new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRe(sp.name.trim())}(?![\\p{L}\\p{N}])`,
      "iu",
    ),
  }));
  const quoted = segs.some((s) => s.quoted);
  const split =
    settings.readMode === "split" &&
    quoted &&
    (named.length > 0 || (!!voice && !!narrator && voice !== narrator));
  const perQuote = settings.readMode === "dialogue" && named.length > 0;
  if (!split && !perQuote) {
    const spoken =
      settings.readMode === "dialogue"
        ? segs
            .filter((s) => s.quoted)
            .map((s) => s.text)
            .join(" ")
        : text;
    return chunks(spoken).map((part) => ({
      model,
      speed: dialogue.speed,
      volume: dialogue.volume,
      text: part,
      referenceIds: voice ? [voice] : [],
    }));
  }
  const runs: (Voice & { text: string })[] = [];
  let quoteIndex = 0;
  segs.forEach((s, i) => {
    const picked = s.quoted ? attributed?.[quoteIndex++] : undefined;
    if (!s.quoted && perQuote) return;
    const byModel = picked
      ? named.find((n) => n.name === picked.toLowerCase())
      : undefined;
    const byName = s.quoted && !byModel ? speakerOf(segs, i, named) : undefined;
    const v = s.quoted ? (byModel ?? byName ?? dialogue) : narration;
    if (s.quoted)
      trace?.push(
        byModel ? `m:${byModel.name}` : byName ? `n:${byName.name}` : "d",
      );
    const last = runs.at(-1);
    if (
      last &&
      last.ref === v.ref &&
      last.speed === v.speed &&
      last.volume === v.volume
    )
      last.text += ` ${s.text}`;
    else
      runs.push({ ref: v.ref, speed: v.speed, volume: v.volume, text: s.text });
  });
  return runs.flatMap((r) =>
    chunks(r.text).map((part) => ({
      model,
      speed: r.speed,
      volume: r.volume,
      text: part,
      referenceIds: r.ref ? [r.ref] : [],
    })),
  );
}

async function synthesize(
  apiKey: string,
  body: FishTtsBody,
  signal: AbortSignal,
): Promise<Blob> {
  const res = await fetch("/api/ai/voice/fish/tts", {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    // No numeric status on the error: handleError sends any 401 to the login
    // page, and a wrong Fish key is a 401 too.
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new Error(`Fish Audio ${res.status}: ${detail}`);
  }
  return res.blob();
}

// Whatever is loading, playing or paused, so its button can switch.
type VoicePlayback = { key: string; paused: boolean; loading: boolean };
export const voicePlaybackAtom = atom<VoicePlayback | null>(null);
const setPlayback = (v: VoicePlayback | null) =>
  chatStore.set(voicePlaybackAtom, v);

// Why the speaker model's answer was not used, so the play button can say so.
export const voiceFallbackAtom = atom<{ key: string; cause: string } | null>(
  null,
);

// One element plays every clip in turn. iOS lets it start after awaits once a
// tap has started it, and Web Audio there freezes its clock for good after
// enough playback (WebKit 263627, 276687, 230192), until the tab is closed.
let audio: HTMLAudioElement | null = null;
let current: string | null = null;
let queue: string[] = [];
let generation = 0;
// Stop ends the Fish request too, so a cancelled generation is not billed in full.
let pending: AbortController | null = null;
let plays = 0;

const SILENCE =
  "data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YRAAAAAAAAAAAAAAAAAAAAAAAAAA";

function element(): HTMLAudioElement {
  if (audio) return audio;
  const el = new Audio();
  el.preload = "auto";
  el.onended = () => {
    if (!current) return;
    void playNext()?.catch(() => stopVoice());
  };
  el.onerror = () => {
    if (!current) return;
    logChatDebug("voice.error", { code: el.error?.code ?? null, plays });
    void playNext()?.catch(() => stopVoice());
  };
  audio = el;
  return el;
}

function playNext(): Promise<void> | undefined {
  if (current) URL.revokeObjectURL(current);
  current = queue.shift() ?? null;
  if (!current) {
    stopVoice();
    return;
  }
  const el = element();
  el.src = current;
  return el.play();
}

// Every tap path calls this before its first await: the play() has to run
// inside the gesture for iOS to allow the element later.
export function unlockVoice(): Promise<void> {
  const el = element();
  if (current && !el.paused) return Promise.resolve();
  el.src = SILENCE;
  return el.play();
}
export const AUDIO_BLOCKED = msg("ERRORS.VOICE_AUDIO_BLOCKED");

let primeArmed = false;

export function primeVoicePlayback() {
  if (primeArmed || typeof window === "undefined") return;
  primeArmed = true;
  window.addEventListener(
    "pointerdown",
    () => void unlockVoice().catch(() => {}),
    { once: true, capture: true },
  );
}

export function stopVoice() {
  generation++;
  pending?.abort();
  pending = null;
  for (const url of queue) URL.revokeObjectURL(url);
  queue = [];
  if (current) {
    URL.revokeObjectURL(current);
    current = null;
    audio?.pause();
  }
  setPlayback(null);
}

export function pauseVoice() {
  const playing = chatStore.get(voicePlaybackAtom);
  if (!audio || !current || !playing) return;
  audio.pause();
  setPlayback({ key: playing.key, paused: true, loading: false });
}

export function resumeVoice() {
  const playing = chatStore.get(voicePlaybackAtom);
  if (!audio || !current || !playing) return;
  void audio.play().catch(() => {});
  setPlayback({ key: playing.key, paused: false, loading: false });
}

// The reply with every quote numbered, for a model to say who speaks each one.
const THOUGHT = "\u2063";

function attributionAsk(
  settings: VoiceSettingsRow,
  rawText: string,
  characterVoiceId: string | null,
) {
  if (settings.readMode === "all") return null;
  const speakers = namedSpeakers(settings);
  // Every pick would land on the voice unclaimed lines already use.
  const voice = characterVoiceId || settings.voiceId;
  if (
    speakers.every(
      (sp) =>
        sp.voiceId === voice &&
        sp.speed === settings.speed &&
        sp.volume === settings.volume,
    )
  )
    return null;
  const names = speakers.map((sp) => sp.name.trim());
  // Asterisk thoughts become quotes for reading; this copy keeps a mark on
  // them so the model can tell a thought from speech. Same quote positions,
  // so the numbering matches the read text.
  const marked = settings.asteriskAsDialogue
    ? speechText(
        rawText.replace(ASTERISK_RE, `\u201c${THOUGHT}$1\u201d`),
        settings.model,
      )
    : readableText(settings, rawText);
  let quotes = 0;
  const text = segments(marked)
    .map((s) => {
      if (!s.quoted) return s.text;
      const thought = s.text.includes(THOUGHT);
      return `[${++quotes}${thought ? " thought" : ""}] ${s.text.replace(THOUGHT, "")}`;
    })
    .join(" ")
    .slice(0, 12_000);
  return quotes > 0 ? { text, names, quotes } : null;
}

// A chosen model is often a slow reasoning one; the free trio answers fast.
const ATTRIBUTION_TIMEOUT_MS = 12_000;
const CHOSEN_MODEL_TIMEOUT_MS = 45_000;

// A custom provider model is asked straight from the browser, like every other
// call to it; anything else goes through the gateway route.
async function askCustomModel(
  modelId: string,
  ask: VoiceSpeakersBody,
  signal: AbortSignal,
): Promise<(string | null)[] | null> {
  const custom = await resolveCustomModel(modelId);
  if (!custom) return null;
  const res = await providerFetch(custom.ctx, "/chat/completions", {
    json: {
      model: custom.model,
      stream: false,
      max_tokens: speakerMaxTokens(ask),
      messages: [
        { role: "system", content: speakerSystem(ask.system) },
        { role: "user", content: speakerPrompt(ask) },
      ],
    },
    signal,
  });
  if (!res.ok) throw new UnusableAttribution(`http ${res.status}`);
  const choice = rec(
    recArr(rec(await res.json().catch(() => null))?.choices)[0],
  );
  const content = rec(choice?.message)?.content;
  if (typeof content !== "string" || !content.trim())
    throw new UnusableAttribution(
      choice?.finish_reason === "length" ? "out-of-tokens" : "no-content",
    );
  return parseSpeakers(content, ask);
}

// A category only, so the log never carries what the model wrote.
const failureReason = (err: unknown) =>
  err instanceof UnusableAttribution
    ? err.reason
    : err instanceof Error
      ? err.name
      : "unknown";

type Attribution = {
  picks: (string | null)[] | null;
  via: "free" | "model" | "custom";
  outcome: "ok" | "failed" | "timeout";
  reason?: string;
  ms: number;
};

async function attributeQuotes(
  settings: VoiceSettingsRow,
  question: NonNullable<ReturnType<typeof attributionAsk>>,
): Promise<Attribution> {
  const model = settings.speakerModel ?? undefined;
  const system = settings.speakerPrompt?.trim();
  const ask: VoiceSpeakersBody = system ? { ...question, system } : question;
  const via = !model ? "free" : isCustomModelId(model) ? "custom" : "model";
  const started = performance.now();
  const wait = model ? CHOSEN_MODEL_TIMEOUT_MS : ATTRIBUTION_TIMEOUT_MS;
  const signal = AbortSignal.timeout(wait);
  const call: Promise<Attribution["picks"]> =
    via === "custom" && model
      ? askCustomModel(model, ask, signal)
      : rpc.api.ai.chat["voice-speakers"]
          .post({
            ...ask,
            ...(model ? { model } : {}),
            ...(model && settings.speakerGroup
              ? { group: settings.speakerGroup }
              : {}),
          })
          .then((res) => {
            const data = handleElysia(res);
            if (!data.picks)
              throw new UnusableAttribution(data.reason ?? "unknown");
            return data.picks;
          });
  let reason: string | undefined;
  const timeout = new Promise<"timeout">((r) =>
    setTimeout(() => r("timeout"), wait),
  );
  const result = await Promise.race([
    call.catch((err: unknown) => {
      reason = failureReason(err);
      return null;
    }),
    timeout,
  ]);
  const ms = Math.round(performance.now() - started);
  if (result === "timeout") return { picks: null, via, outcome: "timeout", ms };
  return {
    picks: result,
    via,
    outcome: result ? "ok" : "failed",
    ...(reason ? { reason } : {}),
    ms,
  };
}

export async function speak(
  key: string,
  settings: VoiceSettingsRow,
  text: string,
  characterVoiceId: string | null,
): Promise<void> {
  if (buildTtsBodies(settings, text, characterVoiceId).length === 0) return;
  const ready = unlockVoice();
  ready.catch(() => {});
  stopVoice();
  const mine = generation;
  setPlayback({ key, paused: false, loading: true });
  const ask = attributionAsk(settings, text, characterVoiceId);
  const attribution = ask ? await attributeQuotes(settings, ask) : null;
  const attributed = attribution?.picks ?? null;
  if (mine !== generation) return;
  if (attribution && attribution.outcome !== "ok")
    chatStore.set(voiceFallbackAtom, {
      key,
      cause:
        attribution.outcome === "timeout"
          ? `timeout ${Math.round(attribution.ms / 1000)} s`
          : (attribution.reason ?? "unknown"),
    });
  const trace: string[] = [];
  const bodies = buildTtsBodies(
    settings,
    text,
    characterVoiceId,
    attributed ?? undefined,
    trace,
  );
  const thoughtAt = new Set(
    [...(ask?.text.matchAll(/\[(\d+) thought\]/g) ?? [])].map((m) =>
      Number(m[1]),
    ),
  );
  // Names and sources only: the export never carries chat or model text.
  if (ask && attribution)
    logChatDebug("voice.attribution", {
      via: attribution.via,
      outcome: attribution.outcome,
      ...(attribution.reason ? { reason: attribution.reason } : {}),
      ms: attribution.ms,
      quotes: ask.quotes,
      thoughts: thoughtAt.size,
      names: ask.names.join(", "),
      defaultName: !!settings.voiceName?.trim(),
      defaultVoice: !!settings.voiceId,
      cardVoice: !!characterVoiceId && characterVoiceId !== settings.voiceId,
      picks: trace
        .map((x, i) => `${i + 1}${thoughtAt.has(i + 1) ? "t" : ""}:${x}`)
        .join(" "),
    });
  logChatDebug("voice.request", {
    attributed: ask ? attributed !== null : null,
    mode: settings.readMode,
    asterisks: settings.asteriskAsDialogue,
    model: bodies[0]!.model,
    voice: shortVoiceId(characterVoiceId || settings.voiceId),
    narrator: shortVoiceId(settings.narratorVoiceId),
    cardVoice: !!characterVoiceId && characterVoiceId !== settings.voiceId,
    // Voice and length per request only: the export carries no chat text.
    parts: bodies
      .slice(0, 60)
      .map((b) => {
        const v = b.referenceIds[0];
        const sp = (settings.speakers ?? []).findIndex((x) => x.voiceId === v);
        const who = !v
          ? "-"
          : v === settings.narratorVoiceId
            ? "0"
            : sp !== -1
              ? `s${sp + 1}`
              : "1";
        return `${who}:${b.text.length}`;
      })
      .join(" "),
  });
  try {
    const abort = new AbortController();
    pending = abort;
    const blobs: Blob[] = [];
    // A few at a time: a long reply has dozens of runs and Fish rate limits.
    for (let i = 0; i < bodies.length; i += 4)
      blobs.push(
        ...(await Promise.all(
          bodies
            .slice(i, i + 4)
            .map((b) => synthesize(settings.apiKey, b, abort.signal)),
        )),
      );
    if (pending === abort) pending = null;
    if (mine !== generation) return;
    // A refused play can stay pending instead of rejecting on WebKit.
    const started = await Promise.race([
      ready.then(
        () => true,
        () => false,
      ),
      new Promise<false>((r) => setTimeout(() => r(false), 4000)),
    ]);
    if (mine !== generation) return;
    if (!started) throw new Error(AUDIO_BLOCKED);
    queue = blobs.map((b) => URL.createObjectURL(b));
    plays++;
    logChatDebug("voice.play", {
      bytes: blobs.reduce((n, b) => n + b.size, 0),
      requests: blobs.length,
      plays,
    });
    await playNext()?.catch(() => {
      throw new Error(AUDIO_BLOCKED);
    });
    setPlayback({ key, paused: false, loading: false });
    const el = element();
    setTimeout(() => {
      if (mine === generation)
        logChatDebug("voice.clock", { advanced: el.currentTime, plays });
    }, 1000);
  } catch (err) {
    if (mine !== generation) return;
    stopVoice();
    throw err;
  }
}
