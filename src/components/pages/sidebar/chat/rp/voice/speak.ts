"use client";

import { stripThinkBlocks } from "@/lib/ai/chat/think-tags";
import type { VoiceSettingsRow } from "@/lib/db/schema/rows";
import {
  FISH_MODELS,
  MAX_TTS_TEXT,
  type FishTtsBody,
} from "@/lib/validation/voice";
import { msg } from "@/lib/config/constants";
import { chatStore } from "@/store/chat-store";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { atom } from "jotai";

const QUOTE_RE =
  /"[^"\n]+"|\u201c[^\u201d\n]+\u201d|\u201e[^\u201c\n]+\u201c|\u00ab[^\u00bb\n]+\u00bb|\u300c[^\u300d\n]+\u300d/g;

// What a reader would say aloud: no reasoning, code, markup, links or images.
function speechText(raw: string): string {
  return stripThinkBlocks(raw)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_`#~|>]+/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .replace(CAPS_RUN_RE, unshout)
    .trim();
}

// Voices read capitals as shouting or spell them out. A lone word of three
// letters or fewer stays, since that is usually an acronym (OK, FBI).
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

const isFishModel = (m: string): m is FishTtsBody["model"] =>
  FISH_MODELS.some((x) => x === m);

// Split mode sends one request per run of a voice and joins the audio. Fish's
// in-request speaker tags drift and read lines in the wrong voice.
function buildTtsBodies(
  settings: VoiceSettingsRow,
  rawText: string,
  characterVoiceId: string | null,
): FishTtsBody[] {
  const text = speechText(
    settings.asteriskAsDialogue
      ? rawText.replace(ASTERISK_RE, "\u201c$1\u201d")
      : rawText,
  );
  const voice = characterVoiceId || settings.voiceId || null;
  const narrator = settings.narratorVoiceId || null;
  const segs = segments(text);
  const base = {
    model: isFishModel(settings.model) ? settings.model : FISH_MODELS[0],
    speed: settings.speed,
    volume: settings.volume,
  };
  const ref = (id: string | null) => (id ? [id] : []);
  if (settings.readMode === "dialogue") {
    const spoken = segs
      .filter((s) => s.quoted)
      .map((s) => s.text)
      .join(" ");
    return spoken.trim()
      ? [
          {
            ...base,
            text: spoken.slice(0, MAX_TTS_TEXT),
            referenceIds: ref(voice),
          },
        ]
      : [];
  }
  if (
    settings.readMode !== "split" ||
    !voice ||
    !narrator ||
    voice === narrator ||
    !segs.some((s) => s.quoted)
  ) {
    return text.trim()
      ? [
          {
            ...base,
            text: text.slice(0, MAX_TTS_TEXT),
            referenceIds: ref(voice),
          },
        ]
      : [];
  }
  const runs: { quoted: boolean; text: string }[] = [];
  let budget = MAX_TTS_TEXT;
  for (const s of segs) {
    if (budget <= 0) break;
    const part = s.text.slice(0, budget);
    budget -= part.length + 1;
    const last = runs.at(-1);
    if (last && last.quoted === s.quoted) last.text += ` ${part}`;
    else runs.push({ quoted: s.quoted, text: part });
  }
  return runs.map((r) => ({
    ...base,
    ...(!r.quoted && {
      speed: settings.narratorSpeed,
      volume: settings.narratorVolume,
    }),
    text: r.text,
    referenceIds: [r.quoted ? voice : narrator],
  }));
}

function joinBuffers(ac: AudioContext, parts: AudioBuffer[]): AudioBuffer {
  if (parts.length === 1) return parts[0]!;
  const channels = Math.max(...parts.map((b) => b.numberOfChannels));
  const out = ac.createBuffer(
    channels,
    parts.reduce((n, b) => n + b.length, 0),
    parts[0]!.sampleRate,
  );
  let at = 0;
  for (const b of parts) {
    for (let c = 0; c < channels; c++)
      out
        .getChannelData(c)
        .set(b.getChannelData(Math.min(c, b.numberOfChannels - 1)), at);
    at += b.length;
  }
  return out;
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

// iOS only lets audio start without a tap once a tap has resumed the context,
// so one AudioContext is resumed on the first touch and reused.
let ctx: AudioContext | null = null;
let source: AudioBufferSourceNode | null = null;
let generation = 0;
// Stop ends the Fish request too, so a cancelled generation is not billed in full.
let pending: AbortController | null = null;
let plays = 0;
// iOS Safari can leave a context "running" with a frozen clock and no sound
// until the tab closes; the next tap then starts over with a new one.
let wedged = false;

function context(): AudioContext {
  const state: string | undefined = ctx?.state;
  if (ctx && (wedged || state === "closed" || state === "interrupted")) {
    logChatDebug("voice.context_replaced", { state, wedged, plays });
    void ctx.close().catch(() => {});
    ctx = null;
    source = null;
    wedged = false;
  }
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

// iOS leaves a context that sat in a hidden tab with a frozen clock, so an idle
// one is dropped and the next tap starts a fresh one.
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || source || !ctx) return;
    void ctx.close().catch(() => {});
    ctx = null;
    wedged = false;
  });

let primeArmed = false;

// WebKit refuses a resume that runs after an await ("Failed to start the audio
// device"), so every tap path calls this before its first await.
export const unlockVoice = () => context().resume();
export const AUDIO_BLOCKED = msg("ERRORS.VOICE_AUDIO_BLOCKED");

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
  const playing = source;
  source = null;
  if (playing) {
    playing.onended = null;
    playing.stop();
  }
  setPlayback(null);
}

// Suspending the context freezes the one source in place; resuming continues
// it without asking Fish again.
export function pauseVoice() {
  const current = chatStore.get(voicePlaybackAtom);
  if (!ctx || !source || !current) return;
  void ctx.suspend();
  setPlayback({ key: current.key, paused: true, loading: false });
}

export function resumeVoice() {
  const current = chatStore.get(voicePlaybackAtom);
  if (!ctx || !source || !current) return;
  void ctx.resume();
  setPlayback({ key: current.key, paused: false, loading: false });
}

export async function speak(
  key: string,
  settings: VoiceSettingsRow,
  text: string,
  characterVoiceId: string | null,
): Promise<void> {
  const bodies = buildTtsBodies(settings, text, characterVoiceId);
  if (bodies.length === 0) return;
  logChatDebug("voice.request", {
    mode: settings.readMode,
    asterisks: settings.asteriskAsDialogue,
    model: bodies[0]!.model,
    // Voice and length per request only: the export carries no chat text.
    parts: bodies
      .slice(0, 60)
      .map((b) => {
        const v = b.referenceIds[0];
        const who = !v ? "-" : v === settings.narratorVoiceId ? "0" : "1";
        return `${who}:${b.text.length}`;
      })
      .join(" "),
  });
  const ready = unlockVoice();
  ready.catch(() => {});
  stopVoice();
  const mine = generation;
  setPlayback({ key, paused: false, loading: true });
  try {
    const ac = context();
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
    const buffer = joinBuffers(
      ac,
      await Promise.all(
        blobs.map(async (b) => ac.decodeAudioData(await b.arrayBuffer())),
      ),
    );
    if (mine !== generation) return;
    // A refused resume can stay pending instead of rejecting on WebKit.
    const started = await Promise.race([
      ready.then(
        () => true,
        () => false,
      ),
      new Promise<false>((r) => setTimeout(() => r(false), 4000)),
    ]);
    if (mine !== generation) return;
    if (!started || ac.state !== "running") throw new Error(AUDIO_BLOCKED);
    const node = ac.createBufferSource();
    node.buffer = buffer;
    node.connect(ac.destination);
    node.onended = () => {
      if (source === node) stopVoice();
    };
    source = node;
    const startedAt = ac.currentTime;
    node.start();
    plays++;
    logChatDebug("voice.play", {
      state: ac.state,
      contextRate: ac.sampleRate,
      bufferRate: buffer.sampleRate,
      channels: buffer.numberOfChannels,
      seconds: Math.round(buffer.duration * 10) / 10,
      bytes: blobs.reduce((n, b) => n + b.size, 0),
      requests: blobs.length,
      plays,
    });
    setPlayback({ key, paused: false, loading: false });
    await new Promise((r) => setTimeout(r, 1000));
    if (source !== node || chatStore.get(voicePlaybackAtom)?.paused) return;
    const advanced = ac.currentTime - startedAt;
    logChatDebug("voice.clock", {
      state: ac.state,
      advanced: Math.round(advanced * 100) / 100,
      plays,
    });
    // A frozen clock plays nothing while the button shows pause.
    if (advanced < 0.2) {
      wedged = true;
      throw new Error(AUDIO_BLOCKED);
    }
  } catch (err) {
    if (mine !== generation) return;
    stopVoice();
    throw err;
  }
}
