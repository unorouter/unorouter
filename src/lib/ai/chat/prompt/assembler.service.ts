import { parseStringMap, rec } from "@/lib/utils/base";
import {
  DEFAULT_AUTHOR_NOTE_DEPTH,
  DEFAULT_CHAT_MEMORY,
  LEGACY_LORE_BUDGET_FLOOR,
  LORE_LIMITS_SINCE,
} from "@/lib/config/constants";
import { logger } from "@/lib/utils/logger";
import {
  parseExtraBody as parseExtraBodyShared,
  type StreamOverrides,
} from "@/lib/validation/chat";
import type { LoadedConvContext } from "@/lib/types";
import {
  SAMPLING_FIELDS,
  type SamplingFieldName,
} from "@/lib/validation/rp-forms";
import type { CharacterRow } from "@/lib/db/schema/rows";
import { countTokens } from "@/lib/ai/chat/tokenizer";
import { applyInject, selectLorebookEntries } from "./lorebook";
import { parseExampleMessages } from "./example-messages";
import {
  expandMacros,
  type HistoryTurn,
  type MacroScope,
} from "@/lib/ai/chat/macros";
import {
  DEFAULT_PROMPT_TEMPLATE,
  parsePromptTemplate,
  walkTemplate,
  type PromptPart,
  type SlotBlock,
  type TemplateSlots,
} from "./template";

export type DepthInjection = {
  text: string;
  depth: number;
  role?: "system" | "user" | "assistant";
};

function mergeSampling(
  dest: AssembledSystem["sampling"],
  src: Partial<Record<SamplingFieldName, number | null>> | null | undefined,
): void {
  if (!src) return;
  for (const field of SAMPLING_FIELDS) {
    const v = src[field];
    if (v != null) dest[field] = v;
  }
}

export type AssembledSystem = {
  system: string | undefined;
  sampling: Partial<Record<SamplingFieldName, number>>;
  reasoningEffort?: string;
  chatMemory: number;
  contextTokens?: number;
  streamingEnabled: boolean;
  authorNote?: DepthInjection;
  extraBody?: Record<string, unknown>;
  providerRouting?: ProviderRouting;
  prefill?: string;
  reasoningPrefill?: string;
  presetId?: string;
  promptParts: PromptPart[];
  promptTokens: number;
  vars: MacroScope;
  flags: {
    forceAlternateRoles: boolean;
    noSystemRole: boolean;
    mustStartWithUserInput: boolean;
    geminiBlockOff: boolean;
    disableCaching: boolean;
    keepReasoning: boolean;
    keepReasoningTurns: number | null;
    keepSystemRoles: boolean;
  };
};

function parseExtraBody(
  raw: string | null | undefined,
): Record<string, unknown> | undefined {
  const r = parseExtraBodyShared(raw);
  return r.state === "valid" ? r.parsed : undefined;
}

const CHAR_OVERRIDE_FIELDS = [
  "name",
  "description",
  "personality",
  "scenario",
  "exampleMessages",
  "systemPrompt",
  "postHistoryInstructions",
] as const;

function applyCharOverrides(
  character: CharacterRow,
  overrides: unknown,
): CharacterRow {
  const ov = rec(overrides);
  if (!ov) return character;
  const merged = { ...character };
  for (const f of CHAR_OVERRIDE_FIELDS) {
    const v = ov[f];
    if (typeof v === "string") merged[f] = v;
  }
  return merged;
}

const PROVIDER_ROUTING_LIST_KEYS: readonly ("order" | "only" | "ignore")[] = [
  "order",
  "only",
  "ignore",
];

type ProviderRouting = {
  order?: string[];
  only?: string[];
  ignore?: string[];
  sort?: string;
};

function parseProviderRouting(
  raw: string | null | undefined,
): ProviderRouting | undefined {
  if (!raw) return undefined;
  try {
    const src = rec(JSON.parse(raw));
    if (!src) return undefined;
    const out: ProviderRouting = {};
    for (const k of PROVIDER_ROUTING_LIST_KEYS) {
      const v = src[k];
      if (Array.isArray(v) && v.length > 0) out[k] = v.map(String);
    }
    if (typeof src.sort === "string" && src.sort) out.sort = src.sort;
    return Object.keys(out).length > 0 ? out : undefined;
  } catch {
    return undefined;
  }
}

function baseAssembled(system: string | undefined): AssembledSystem {
  return {
    system,
    sampling: {},
    chatMemory: DEFAULT_CHAT_MEMORY,
    streamingEnabled: true,
    promptTokens: 0,
    promptParts: [
      ...(system
        ? [
            {
              kind: "message",
              role: "system",
              text: system,
            } satisfies PromptPart,
          ]
        : []),
      { kind: "chatHistory", rangeStart: -1000, rangeEnd: "end" },
    ],
    vars: {
      user: "User",
      char: "Assistant",
      user_description: "",
      char_description: "",
      scenario: "",
      personality: "",
      vars: {},
    },
    flags: {
      forceAlternateRoles: false,
      noSystemRole: false,
      mustStartWithUserInput: false,
      geminiBlockOff: false,
      disableCaching: false,
      keepReasoning: false,
      keepReasoningTurns: null,
      keepSystemRoles: false,
    },
  };
}

export function assembleFromOverrides(
  overrides: StreamOverrides | undefined,
  fallbackSystemMessage: string | undefined,
): AssembledSystem {
  const sampling: AssembledSystem["sampling"] = {};
  mergeSampling(sampling, overrides);
  const sections: string[] = [];
  if (fallbackSystemMessage) sections.push(fallbackSystemMessage);
  if (overrides?.systemPromptOverride)
    sections.push(overrides.systemPromptOverride);
  const authorNote = overrides?.authorNote
    ? {
        text: overrides.authorNote,
        depth: overrides.authorNoteDepth ?? DEFAULT_AUTHOR_NOTE_DEPTH,
      }
    : undefined;
  const overridesSystem = sections.length ? sections.join("\n\n") : undefined;
  const base = baseAssembled(overridesSystem);
  if (authorNote) authorNote.text = expandMacros(authorNote.text, base.vars);
  return {
    ...base,
    sampling,
    reasoningEffort: overrides?.reasoningEffort ?? undefined,
    chatMemory: overrides?.chatMemory ?? DEFAULT_CHAT_MEMORY,
    contextTokens: overrides?.contextTokens ?? undefined,
    streamingEnabled: overrides?.streamingEnabled ?? true,
    authorNote,
    extraBody: parseExtraBody(overrides?.extraBody),
  };
}

type AssembleOpts = {
  globalVars?: string | null;
  history?: HistoryTurn[];
  seedVars?: Record<string, string>;
  model?: string;
  maxContext?: number;
  speakingCharacterId?: string;
  clientEnv?: {
    viewportW?: number;
    viewportH?: number;
    locale?: string;
    timeZone?: string;
  };
  prefillSupported?: boolean;
};

export async function assembleForStream(
  convId: string,
  recentUserTexts: string[],
  fallbackSystemMessage: string | undefined,
  ctx: LoadedConvContext,
  opts?: AssembleOpts,
): Promise<AssembledSystem> {
  const history = opts?.history;
  const { settings, persona, preset, lbRows, lbEntries } = ctx;

  let boundCharacters = ctx.boundCharacters;
  if (opts?.speakingCharacterId) {
    const idx = boundCharacters.findIndex(
      (b) => b.binding.characterId === opts.speakingCharacterId,
    );
    if (idx > 0) {
      boundCharacters = [
        boundCharacters[idx],
        ...boundCharacters.slice(0, idx),
        ...boundCharacters.slice(idx + 1),
      ];
    }
  }

  const primary = boundCharacters[0]?.character;
  const isGroupTurn = boundCharacters.length > 1;
  const userName = persona?.name ?? "User";
  const charName = primary?.name ?? "Assistant";
  const userDesc = persona?.description ?? "";
  const charDesc = primary?.description ?? "";
  const scenario = primary?.scenario ?? "";

  const macroScope: MacroScope = {
    user: userName,
    char: charName,
    user_description: userDesc,
    char_description: charDesc,
    scenario,
    personality: primary?.personality ?? "",
    vars: opts?.seedVars ?? parseStringMap(settings.vars),
    globalVars: parseStringMap(opts?.globalVars),
    tempVars: {},
    history,
    seed: `${convId}:${history?.length ?? 0}`,
    model: opts?.model ?? settings.defaultModel ?? undefined,
    maxContext: opts?.maxContext,
    mainPrompt: preset?.mainPrompt ?? undefined,
    jailbreak: preset?.postHistory ?? undefined,
    globalNote:
      settings.systemPromptOverride ?? primary?.systemPrompt ?? undefined,
    prefill: preset?.prefill ?? undefined,
    authorNote: settings.authorNote ?? undefined,
    viewport:
      opts?.clientEnv?.viewportW != null && opts?.clientEnv?.viewportH != null
        ? { w: opts.clientEnv.viewportW, h: opts.clientEnv.viewportH }
        : undefined,
    locale: opts?.clientEnv?.locale,
    timeZone: opts?.clientEnv?.timeZone,
    firstMessage: primary?.firstMessage ?? undefined,
    alternateGreetings: primary?.alternateGreetings ?? undefined,
    fmIndex: settings.firstMsgIndex ?? -1,
    exampleMessage: primary?.exampleMessages ?? undefined,
    lorebooks: lbEntries,
    prefillSupported: opts?.prefillSupported,
  };
  const expand = (text: string | null | undefined) =>
    text ? expandMacros(text, macroScope) : "";

  // {{slot}} is also a macro that expands to nothing outside a loop.
  const expandFormat = (format: string) =>
    expand(format.replace("{{slot}}", "\uE000")).replace("\uE000", "{{slot}}");

  const booksById = new Map(lbRows.map((b) => [b.id, b]));
  const scanTexts = history
    ? history
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => m.text)
        .reverse()
    : recentUserTexts;
  const selected = selectLorebookEntries(scanTexts, lbEntries, booksById, {
    chatLength: history?.length ?? recentUserTexts.length,
    greetingIndex: (macroScope.fmIndex ?? -1) + 1,
    vars: macroScope.vars,
    seed: macroScope.seed,
    budgetFloor:
      settings.createdAt.getTime() < LORE_LIMITS_SINCE
        ? LEGACY_LORE_BUDGET_FLOOR
        : 0,
  });

  const joinNonEmpty = (parts: string[]) =>
    parts.filter(Boolean).join("\n\n").trim();
  // @@inject_at lore, keyed by RisuAI's prompt card names.
  const injections = selected.flatMap((e) =>
    e.injectAt ? [{ at: e.injectAt, text: expand(e.content) }] : [],
  );
  const injectInto = (location: string, text: string) =>
    injections
      .filter((i) => i.at.location === location)
      .reduce((acc, i) => applyInject(acc, i.at, i.text), text)
      .trim();

  const mainSlot = joinNonEmpty([
    expand(preset?.mainPrompt),
    fallbackSystemMessage ?? "",
  ]);

  const lorebookBlocks = selected
    .filter((e) => !e.injectAt)
    .map((e) => ({
      text: expand(e.content),
      role: e.injectionRole ?? "system",
    }))
    .filter((b) => b.text.trim().length > 0);

  const charBlocks: string[] = [];
  // A group turn describes ONLY the speaking character. Handing the model every
  // cast member's card is what made it answer as the whole cast in one reply.
  const describedCharacters = isGroupTurn
    ? boundCharacters.slice(0, 1)
    : boundCharacters;
  for (let i = 0; i < describedCharacters.length; i++) {
    const binding = describedCharacters[i];
    const ch = applyCharOverrides(binding.character, binding.binding.overrides);
    const charBlock: string[] = [];
    if (ch.description) {
      charBlock.push(`# ${ch.name}\n\n${expand(ch.description)}`);
    } else if (ch.name) {
      charBlock.push(`# ${ch.name}`);
    }
    if (ch.personality)
      charBlock.push(`## Personality\n${expand(ch.personality)}`);
    if (ch.scenario) charBlock.push(`## Scenario\n${expand(ch.scenario)}`);
    if (charBlock.length > 0) charBlocks.push(charBlock.join("\n\n"));
  }
  const descriptionSlot = joinNonEmpty(charBlocks);

  const chatPersonas = [...(persona ? [persona] : []), ...ctx.extraPersonas];
  const personaSlot = joinNonEmpty([
    ...chatPersonas.map((p) =>
      joinNonEmpty([
        `# User persona: ${p.name}`,
        expand(p.description),
        p.personality ? `## Personality\n${expand(p.personality)}` : "",
      ]),
    ),
    chatPersonas.length > 1
      ? `The user plays ${chatPersonas.map((p) => p.name).join(", ")}. Each user message starts with the name of the one speaking.`
      : "",
  ]);

  const sysOverride =
    settings.systemPromptOverride ?? primary?.systemPrompt ?? null;
  const systemPromptSlot = sysOverride ? expand(sysOverride) : "";

  const postHistorySlot = injectInto(
    "jailbreak",
    joinNonEmpty([
      expand(primary?.postHistoryInstructions),
      expand(preset?.postHistory),
      // Last instruction before generation, where it holds best.
      isGroupTurn ? `[Write the next reply only as ${charName}]` : "",
    ]),
  );

  const sys = (text: string): SlotBlock | null =>
    text ? { text, role: "system" } : null;
  const prefillText = preset?.prefill ? expand(preset.prefill) : "";
  const slots: TemplateSlots = {
    main: sys(injectInto("main", mainSlot)),
    lorebook: lorebookBlocks,
    description: sys(injectInto("description", descriptionSlot)),
    persona: sys(injectInto("persona", personaSlot)),
    systemPrompt: sys(injectInto("globalNote", systemPromptSlot)),
    prefill: prefillText ? { text: prefillText, role: "assistant" } : null,
    reasoningPrefill: null,
    postHistory: postHistorySlot
      ? {
          text: postHistorySlot,
          role: preset?.postHistoryRole === "user" ? "user" : "system",
        }
      : null,
  };

  const template =
    parsePromptTemplate(preset?.promptTemplate) ?? DEFAULT_PROMPT_TEMPLATE;
  const reasoningPrefillText =
    preset?.reasoningPrefill &&
    template.some((i) => i.type === "slot" && i.slot === "reasoningPrefill")
      ? expand(preset.reasoningPrefill)
      : "";
  const promptParts = walkTemplate(
    template.map((item) => {
      if (item.type === "plain") return { ...item, text: expand(item.text) };
      if (item.type === "slot" && item.innerFormat)
        return { ...item, innerFormat: expandFormat(item.innerFormat) };
      return item;
    }),
    slots,
  );

  const exampleTurns = parseExampleMessages(
    primary?.exampleMessages,
    charName,
  ).map((t): PromptPart => ({
    kind: "message",
    role: t.role,
    text: expand(t.text),
  }));
  if (exampleTurns.length > 0) {
    const histIdx = promptParts.findIndex((p) => p.kind === "chatHistory");
    const at = histIdx === -1 ? promptParts.length : histIdx;
    promptParts.splice(at, 0, ...exampleTurns);
  }

  const leadSystem: string[] = [];
  for (const p of promptParts) {
    if (p.kind === "message" && p.role === "system") leadSystem.push(p.text);
    else break;
  }
  const system = joinNonEmpty(leadSystem) || fallbackSystemMessage;

  const authorNote = settings.authorNote
    ? {
        text: expand(settings.authorNote),
        depth: settings.authorNoteDepth ?? DEFAULT_AUTHOR_NOTE_DEPTH,
      }
    : undefined;

  const sampling: AssembledSystem["sampling"] = {};
  mergeSampling(sampling, preset);
  mergeSampling(sampling, settings);

  const extraBody =
    parseExtraBody(settings.extraBody) ?? parseExtraBody(preset?.extraBody);

  const reasoningEffort =
    settings.reasoningEffort ??
    preset?.reasoningEffort ??
    primary?.defaultReasoningEffort ??
    undefined;

  logger.debug("Stream prompt assembled", {
    context: "stream.assembler",
    convId,
    hasCharacter: !!primary,
    hasPersona: !!persona,
    hasPreset: !!preset,
    lorebookEntries: selected.length,
    chatMemory: settings.chatMemory,
  });

  return {
    system: system || undefined,
    sampling,
    reasoningEffort: reasoningEffort ?? undefined,
    chatMemory:
      settings.chatMemory ?? preset?.chatMemory ?? DEFAULT_CHAT_MEMORY,
    contextTokens: settings.contextTokens ?? preset?.contextTokens ?? undefined,
    streamingEnabled:
      settings.streamingEnabled ?? preset?.streamingEnabled ?? true,
    authorNote,
    extraBody,
    providerRouting: parseProviderRouting(preset?.providers),
    prefill: prefillText || undefined,
    reasoningPrefill: reasoningPrefillText || undefined,
    presetId: preset?.id ?? undefined,
    promptParts,
    promptTokens: estimatePromptTokens(promptParts, authorNote),
    vars: macroScope,
    flags: {
      forceAlternateRoles: preset?.forceAlternateRoles ?? false,
      noSystemRole: preset?.noSystemRole ?? false,
      mustStartWithUserInput: preset?.mustStartWithUserInput ?? false,
      geminiBlockOff: preset?.geminiBlockOff ?? false,
      disableCaching: preset?.disableCaching ?? false,
      keepReasoning: preset?.keepReasoning ?? false,
      keepReasoningTurns: preset?.keepReasoningTurns ?? null,
      keepSystemRoles: preset?.keepSystemRoles ?? false,
    },
  };
}

function estimatePromptTokens(
  parts: PromptPart[],
  authorNote: DepthInjection | undefined,
): number {
  let total = 0;
  for (const p of parts) if (p.kind === "message") total += countTokens(p.text);
  if (authorNote) total += countTokens(authorNote.text);
  return total;
}
