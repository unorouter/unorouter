import { NONE_VALUE } from "@/lib/config/constants";
import { AIR_PATTERN } from "@/lib/ai/image/constants";
import { isOneOf, isRecord, safeJsonParse } from "@/lib/utils/base";
import type { ConversationRow } from "@/lib/db/schema/rows";
import type { Static } from "elysia";
import { t } from "elysia";
import { unionLiterals } from "./helpers";

const MAX_ID_LEN = 64;
// Exported for the same reason as MAX_TITLE_SEED_LEN below: a sender that
// builds a prompt out of chat history has to stop short of it, or a long
// roleplay 422s here and the feature reads as permanently broken.
export const MAX_TEXT_LEN = 100_000;
const MAX_MODEL_LEN = 128;
// Exported: the sender truncates to it. A first message longer than this used
// to be posted whole and 422'd, so pasting a script meant the chat silently
// never got a title.
export const MAX_TITLE_SEED_LEN = 10_000;
const MAX_MESSAGES_PER_STREAM = 200;

export type ToolCallItemData = {
  toolCallId: string;
  toolName: string;
  input: unknown;
  state: "output-available" | "output-error" | "output-denied";
  output?: unknown;
  errorText?: string;
};

export const linkReadData = t.Object({
  url: t.String(),
  title: t.Union([t.String(), t.Null()]),
  ok: t.Boolean(),
  chars: t.Integer({ minimum: 0 }),
  totalChars: t.Integer({ minimum: 0 }),
  content: t.Optional(t.String()),
  error: t.Optional(t.String()),
});
export type LinkReadData = Static<typeof linkReadData>;

// Shown under a reply when web search was on: found results, or found none.
export const webSearchData = t.Object({
  status: t.Union([t.Literal("used"), t.Literal("empty"), t.Literal("spent")]),
});

export type PersistMessageItem =
  | { type: "text" | "reasoning"; data: { text: string } }
  | { type: "link"; data: LinkReadData }
  | { type: "search"; data: Static<typeof webSearchData> }
  | { type: "tool_call"; data: ToolCallItemData }
  | {
      type: "file" | "image";
      data: { url: string; mime_type: string; name?: string };
    }
  | {
      type: "task";
      data: {
        task_id: string;
        model: string;
        status: string;
        progress?: string;
        kind?: string;
      };
    }
  | {
      type: "error";
      data: {
        message: string;
        model?: string;
        code?: string;
        param?: string;
        status?: number;
        requestId?: string;
      };
    };

export type MessageRole = "system" | "user" | "assistant";

const MESSAGE_ITEM_TYPES = [
  "text",
  "reasoning",
  "tool_call",
  "tool_result",
  "file",
  "image",
  "task",
  "error",
  "link",
  "search",
] as const;
export type MessageItemType = (typeof MESSAGE_ITEM_TYPES)[number];
export const isMessageItemType = isOneOf(MESSAGE_ITEM_TYPES);

export const reasoningEffort = t.Union([
  t.Literal("max"),
  t.Literal("xhigh"),
  t.Literal("high"),
  t.Literal("medium"),
  t.Literal("low"),
  t.Literal("minimal"),
  t.Literal("none"),
]);
export type ReasoningEffort = Static<typeof reasoningEffort>;

export const webSearchEngine = t.Union([
  t.Literal("auto"),
  t.Literal("exa"),
  t.Literal("tavily"),
]);
export type WebSearchEngine = Static<typeof webSearchEngine>;

export const webSearchContextSize = t.Union([
  t.Literal("low"),
  t.Literal("medium"),
  t.Literal("high"),
]);
export type WebSearchContextSize = Static<typeof webSearchContextSize>;

const REASONING_EFFORTS = unionLiterals(reasoningEffort);
const WEB_SEARCH_ENGINES = unionLiterals(webSearchEngine);
const WEB_SEARCH_CONTEXT_SIZES = unionLiterals(webSearchContextSize);

export function narrowReasoningEffort<TFallback extends string>(
  raw: string | null | undefined,
  fallback: TFallback,
): ReasoningEffort | TFallback {
  return REASONING_EFFORTS.find((v) => v === raw) ?? fallback;
}
export function narrowWebSearchEngine(
  raw: string | null | undefined,
): WebSearchEngine {
  return WEB_SEARCH_ENGINES.find((v) => v === raw) ?? "auto";
}
export function narrowWebSearchContextSize(
  raw: string | null | undefined,
): WebSearchContextSize {
  return WEB_SEARCH_CONTEXT_SIZES.find((v) => v === raw) ?? "medium";
}

type ExtraBodyParse =
  | { state: "empty" }
  | { state: "valid"; parsed: Record<string, unknown> }
  | { state: "invalid" };

export function parseExtraBody(raw: string | null | undefined): ExtraBodyParse {
  if (!raw || raw.trim().length === 0) return { state: "empty" };
  const parsed = safeJsonParse<unknown>(raw, null);
  return isRecord(parsed) ? { state: "valid", parsed } : { state: "invalid" };
}

export function formReasoningEffortToValue(
  raw: string | null | undefined,
): ReasoningEffort | null {
  if (!raw || raw === NONE_VALUE) return null;
  return REASONING_EFFORTS.find((v) => v === raw) ?? null;
}

// Also new-chat defaults, so a fresh chat can be set up before its first send.
export type StreamOverrides = Partial<
  Pick<
    ConversationRow,
    | "reasoningEffort"
    | "chatMemory"
    | "contextTokens"
    | "systemPromptOverride"
    | "authorNote"
    | "authorNoteDepth"
    | "webSearchEnabled"
    | "webSearchEngine"
    | "webSearchContextSize"
    | "temperature"
    | "topP"
    | "topK"
    | "minP"
    | "topA"
    | "frequencyPenalty"
    | "presencePenalty"
    | "repetitionPenalty"
    | "maxTokens"
    | "extraBody"
    | "streamingEnabled"
    | "autoScrollStream"
    | "showReasoning"
    | "memoryEnabled"
    | "imageEnabled"
    | "voiceEnabled"
    | "voicePresetId"
    | "utilityModel"
    | "titleModel"
    | "titlePrompt"
    | "promptInstruction"
    | "imageModel"
    | "imagePreview"
    | "useCharAvatarRef"
  >
>;

export type UpdateConversationSettingsBody = Partial<
  Omit<ConversationRow, "id" | "createdAt" | "updatedAt">
>;

export type UpdateConversationBindingsBody = {
  characters?: Array<{
    characterId: string;
    orderIndex?: number;
    isActive?: boolean;
    overrides?: unknown;
  }>;
  lorebookIds?: string[];
};

export const streamBody = t.Object({
  model: t.String({ maxLength: MAX_MODEL_LEN }),
  messages: t.Array(t.Any(), { maxItems: MAX_MESSAGES_PER_STREAM }),
  convId: t.Optional(t.Union([t.String({ maxLength: MAX_ID_LEN }), t.Null()])),
  group: t.Optional(t.Union([t.String({ maxLength: MAX_ID_LEN }), t.Null()])),
});

export const triggerLlmBody = t.Object({
  prompt: t.String({ maxLength: MAX_TEXT_LEN }),
  model: t.String({ maxLength: MAX_MODEL_LEN }),
  group: t.Optional(t.String({ maxLength: 128 })),
});
export const MAX_SIMILARITY_VALUES = 256;
export const triggerSimilarityBody = t.Object({
  source: t.String({ maxLength: MAX_TEXT_LEN }),
  values: t.Array(t.String({ maxLength: MAX_TEXT_LEN }), {
    maxItems: MAX_SIMILARITY_VALUES,
  }),
});
export const triggerImggenBody = t.Object({
  prompt: t.String({ maxLength: MAX_TEXT_LEN }),
  negative: t.Optional(t.String({ maxLength: MAX_TEXT_LEN })),
  model: t.Optional(t.String({ maxLength: MAX_MODEL_LEN })),
  group: t.Optional(t.String({ maxLength: 128 })),
  air: t.Optional(t.String({ pattern: AIR_PATTERN.source, maxLength: 128 })),
  references: t.Optional(
    t.Array(t.Object({ url: t.String({ maxLength: 15_000_000 }) }), {
      maxItems: 6,
    }),
  ),
});
export const triggerImgTaskBody = t.Object({
  prompt: t.String({ maxLength: MAX_TEXT_LEN }),
  model: t.String({ maxLength: MAX_MODEL_LEN }),
  group: t.Optional(t.String({ maxLength: 128 })),
});

export const titleGenerationBody = t.Object({
  text: t.String({ maxLength: MAX_TITLE_SEED_LEN }),
  // The chat model, sent so a guest cannot title with a paid one. Distinct from
  // titleModel, which is what actually generates the title.
  model: t.Optional(t.String()),
  titleModel: t.Optional(t.String({ maxLength: MAX_MODEL_LEN })),
  titleGroup: t.Optional(t.String({ maxLength: 128 })),
  titlePrompt: t.Optional(t.String({ maxLength: 4_096 })),
});

// Checked on the request headers before the body is read (chat route onRequest).
export const GUEST_REQUEST_MAX_MB = 2;
export const REQUEST_MAX_MB = 25;

export const forwardBody = t.Object(
  {
    model: t.String({ maxLength: MAX_MODEL_LEN }),
    group: t.Optional(
      t.Union([t.String({ maxLength: MAX_MODEL_LEN }), t.Null()]),
    ),
  },
  { additionalProperties: true },
);

export const fetchPageBody = t.Object({
  url: t.String({ minLength: 1, maxLength: 2048 }),
  start: t.Optional(t.Integer({ minimum: 0 })),
});
export type FetchPageBody = Static<typeof fetchPageBody>;

export const webSearchBody = t.Object({
  text: t.String({ maxLength: MAX_TEXT_LEN }),
  engine: t.Optional(webSearchEngine),
  contextSize: t.Optional(webSearchContextSize),
});

export const finalizeTaskBody = t.Object({
  taskId: t.String({ pattern: "^[A-Za-z0-9_-]{1,128}$" }),
});

// Spliced unencoded into the gateway path: "/" or "." would reach other routes.
export const taskIdParams = t.Object({
  taskId: t.String({ pattern: "^[A-Za-z0-9_-]{1,128}$" }),
});
