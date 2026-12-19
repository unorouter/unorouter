"use client";

import {
  convertToModelMessages,
  createUIMessageStream,
  DefaultChatTransport,
  stepCountIs,
  streamText,
  toUIMessageStream,
  wrapLanguageModel,
  type ChatTransport,
  type UIMessageChunk,
} from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { ChatUIMessage } from "@/lib/types";
import { uid } from "@/lib/utils/base";
import { extractErrorDetail } from "@/lib/utils/client";
import { chatReasoningMiddleware } from "@/lib/ai/chat/stream/coalesce-reasoning-middleware";
import {
  prepareChatRequest,
  type PreparedChatRequest,
} from "@/lib/ai/chat/pipeline/prepare.service";
import type { AssemblerDeps } from "@/lib/ai/chat/pipeline/deps";
import {
  buildFinishMeta,
  createMetaCollector,
  makeBuildUsage,
  type TotalUsage,
} from "@/lib/ai/chat/pipeline/finish-meta";
import { makeUpstreamFetch } from "@/lib/ai/chat/provider-mutations";
import { customMediaStream } from "./custom-media-stream";
import { inlineImagesFetch } from "@/lib/ai/chat/stream/inline-images-fetch";
import { resolveCustomModel } from "./provider-fetch";
import { resumableFetch } from "@/lib/ai/chat/stream/resumable-fetch";
import { retryToolStep } from "@/lib/ai/chat/stream/tool-step-retry";
import { isCustomModelId } from "@/lib/ai/chat/custom-provider-id";
import { textOf, type StreamMessages } from "@/lib/ai/chat/pipeline/transforms";
import type { TokenizerRef } from "@/lib/ai/chat/tokenizer";
import { AUTO_GROUP, CHAT_PROVIDER_NAME, msg } from "@/lib/config/constants";
import {
  fingerprintText,
  logChatDebug,
  stashOutgoingRequest,
} from "@/lib/utils/chat-debug-log";
import {
  activeConvOverridesAtom,
  chatDefaultsAtom,
  chatGroupAtom,
  chatModelAtom,
  chatStore,
  chatToolsAtom,
  chatWebSearchAtom,
  globalVarsAtom,
  groupByModelAtom,
  speakingCharacterIdAtom,
} from "@/store/chat-store";
import { authUserId } from "@/hooks/auth/auth-hook";
import getQueryClient from "@/lib/react-query/client";
import { rpc } from "@/lib/rpc";
import { handleElysia } from "@/lib/utils/base";
import { queryKeys } from "@/lib/react-query/keys";
import { isMediaType } from "@/lib/api/pricing";
import { gatewayCodeMessage } from "@/lib/api/own-purpose";
import { buildChatContextFromLocalDb } from "@/lib/db/client/data/chat/chat-context";
import { resolveModelTarget } from "@/components/pages/sidebar/chat/runtime/transport/resolve-model-target";
import { makeStreamTimer } from "@/components/pages/sidebar/chat/runtime/transport/stream-timer";
import { readConvHistoryForSend } from "@/lib/db/client/data/chat/chat";
import { GUEST_USER_ID } from "@/lib/config/constants";
import {
  buildToolSet,
  MAX_TOOL_STEPS,
} from "@/components/pages/sidebar/chat/runtime/tools/registry";
import { readMessageLinks } from "@/components/pages/sidebar/chat/runtime/tools/link-read";

type SendOptions = Parameters<ChatTransport<ChatUIMessage>["sendMessages"]>[0];

// The sdk's wording when the response body stops mid-read: the connection
// dropped, the request itself had succeeded.
const BODY_READ_FAILED = "Failed to process successful response";

// toUIMessageStream flattens the stream error to a STRING, so the detail ships as a
// JSON envelope the card parses back.
function streamErrorText(error: unknown): string {
  const detail = extractErrorDetail(error);
  return JSON.stringify({
    __unoStreamError: true,
    message:
      detail.message === BODY_READ_FAILED
        ? msg("ERRORS.STREAM_CONNECTION_LOST")
        : (gatewayCodeMessage(detail.code) ?? detail.message),
    status: detail.status ?? null,
    code: detail.code ?? null,
    param: detail.param ?? null,
    requestId: detail.requestId ?? null,
  });
}

// Reasoning then streams with NO opening tag, so the extractor must start in
// reasoning mode or the chain of thought lands in the visible reply.
function prefillOpensThink(messages: StreamMessages): boolean {
  const last = messages.at(-1);
  if (last?.role !== "assistant") return false;
  const text = textOf(last.parts);
  const open = text.lastIndexOf("<think>");
  return open !== -1 && !text.includes("</think>", open);
}

// No fallback to "text" when the catalog is unavailable: that sent image models
// down chat completions.
async function isMediaModel(model: string): Promise<boolean> {
  const data = await getQueryClient().ensureQueryData({
    queryKey: queryKeys.pricingCatalog(),
    queryFn: async () =>
      handleElysia(await rpc.api.models.pricing.catalog.get()),
  });
  return isMediaType(data.models?.find((m) => m.model_name === model)?.type);
}

function mergeDbHistory(
  convId: string | null,
  db: Awaited<ReturnType<typeof readConvHistoryForSend>> | null,
  captured: ChatUIMessage[],
): ChatUIMessage[] {
  if (!convId || !db) return captured;
  const branch: ChatUIMessage[] = db.branch;
  logChatDebug("send.history_source", {
    convId,
    dbBranch: branch.length,
    dbTotal: db.allIds.size,
    captured: captured.length,
    walkTruncated: db.activeCount > branch.length + 1,
    activeCount: db.activeCount,
  });
  if (branch.length === 0) return captured;
  const capturedIds = new Set(captured.map((m) => m.id));
  let trimEnd = branch.length;
  while (trimEnd > 0 && !capturedIds.has(branch[trimEnd - 1].id)) trimEnd--;
  // No shared id while the screen shows persisted rows means the branch flags are
  // corrupt (a mass-deactivated root): trust the render.
  if (trimEnd === 0 && captured.some((m) => db.allIds.has(m.id))) {
    logChatDebug("send.history_walk_mismatch", { convId });
    return captured;
  }
  const base = trimEnd === 0 ? branch : branch.slice(0, trimEnd);
  const baseIds = new Set(base.map((m) => m.id));
  // Only the tail BEYOND the deepest persisted match may join: an earlier unmatched
  // captured message is a stale sibling from a branch the DB no longer holds active.
  let lastMatch = -1;
  for (let i = captured.length - 1; i >= 0; i--) {
    if (baseIds.has(captured[i].id)) {
      lastMatch = i;
      break;
    }
  }
  const suffix = captured
    .slice(lastMatch + 1)
    .filter((m) => !baseIds.has(m.id));
  // The prompt row is stored as the run starts, before its links are read.
  const linked = new Map(
    captured
      .filter((m) => m.parts.some((p) => p.type === "data-link"))
      .map((m) => [m.id, m]),
  );
  const withLinks = base.map((m) =>
    m.parts.some((p) => p.type === "data-link") ? m : (linked.get(m.id) ?? m),
  );
  return [...withLinks, ...suffix];
}

async function buildChatRequestBody(
  convId: string | null,
  db: Awaited<ReturnType<typeof readConvHistoryForSend>> | null,
) {
  const chatContext = convId
    ? await buildChatContextFromLocalDb(convId, db?.tipVars ?? null)
    : undefined;
  return {
    model: chatStore.get(chatModelAtom),
    convId,
    webSearch: chatStore.get(chatWebSearchAtom),
    group: chatStore.get(chatGroupAtom),
    overrides:
      chatStore.get(activeConvOverridesAtom) ?? chatStore.get(chatDefaultsAtom),
    chatContext,
    globalVars: chatStore.get(globalVarsAtom),
    speakingCharacterId: chatStore.get(speakingCharacterIdAtom),
    messageTimes: db?.times,
    clientEnv: {
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
      locale: Intl.DateTimeFormat().resolvedOptions().locale,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };
}

async function runClientStream(args: {
  apiKey: string;
  baseURL: string;
  model: string;
  deps: AssemblerDeps;
  options: SendOptions;
  getConvId: () => string | null;
  tokenizer?: TokenizerRef;
  extraHeaders?: Record<string, string>;
  includeUsage?: boolean;
}): Promise<ReadableStream<UIMessageChunk>> {
  const timer = makeStreamTimer(args.model);
  let body: Parameters<typeof prepareChatRequest>[1];
  let prepared: PreparedChatRequest;
  try {
    const convId = args.getConvId();
    const db = convId ? await readConvHistoryForSend(convId) : null;
    const history = mergeDbHistory(convId, db, args.options.messages);
    timer.mark("history");
    body = {
      ...(await buildChatRequestBody(convId, db)),
      model: args.model,
      messages: history,
      ...(args.tokenizer ? { tokenizer: args.tokenizer } : {}),
    };
    prepared = await prepareChatRequest(
      args.apiKey,
      body,
      authUserId(),
      args.deps,
      args.options.abortSignal,
    );
  } catch (err) {
    timer.end("prepare_error");
    throw err;
  }
  timer.mark("prepared");

  const group = chatStore.get(chatGroupAtom);
  const xGroup = group && group !== AUTO_GROUP ? group : null;
  const prefill = prefillOpensThink(prepared.messagesForUpstream);
  const googleDirect =
    URL.parse(args.baseURL)?.hostname === "generativelanguage.googleapis.com";
  const pinnedModels = group
    ? null
    : Object.keys(chatStore.get(groupByModelAtom));

  // A custom provider has no catalog row, so its tools are the user's call.
  const enabledTools = chatStore.get(chatToolsAtom);
  const usedTools = [
    ...new Set(
      prepared.messagesForUpstream.flatMap((m) =>
        m.parts.flatMap((p) => (p.type === "dynamic-tool" ? [p.toolName] : [])),
      ),
    ),
  ];
  const toolAlerts: { kind: string; text: string }[] = [];
  let tools: ReturnType<typeof buildToolSet>;
  // Tools only earlier turns used stay declared but locked: a model that sees
  // calls in its history and no tools invents calls and ends without text.
  let toolsLocked = false;
  if (enabledTools.length > 0 || usedTools.length > 0) {
    const info = await args.deps.getModelInfo(args.model);
    const supportsTools =
      !info ||
      info.metadata?.supportsTools === true ||
      (info.metadata?.supportedParameters ?? []).includes("tools");
    if (supportsTools) {
      toolsLocked = enabledTools.length === 0;
      tools = buildToolSet(
        toolsLocked ? usedTools : enabledTools,
        authUserId() !== GUEST_USER_ID,
        args.getConvId(),
        prepared.effectiveSystem,
      );
    } else if (enabledTools.length > 0)
      toolAlerts.push({
        kind: "info",
        text: msg("CHAT.TOOLS.UNSUPPORTED_MODEL"),
      });
  }

  const wireOptions = prepared.providerOptions[CHAT_PROVIDER_NAME] ?? {};
  logChatDebug("request.shape", {
    model: args.model,
    selectedModel: chatStore.get(chatModelAtom) ?? null,
    group: group ?? null,
    pinnedModels,
    xGroupSent: xGroup,
    prefill,
    systemChars: prepared.effectiveSystem?.length ?? 0,
    messages: prepared.messagesForUpstream.map((m) => ({
      role: m.role,
      chars: m.parts.reduce((n, p) => n + ("text" in p ? p.text.length : 0), 0),
    })),
    modelParams: prepared.modelParams,
    options: Object.fromEntries(
      Object.entries(wireOptions).map(([k, v]) => [
        k,
        typeof v === "number" ||
        typeof v === "boolean" ||
        k === "reasoningEffort" ||
        k === "provider"
          ? v
          : typeof v === "string"
            ? `str(${v.length})`
            : Array.isArray(v)
              ? `arr(${v.length})`
              : `obj(${Object.keys(v ?? {}).length})`,
      ]),
    ),
  });

  stashOutgoingRequest({
    ts: Date.now(),
    model: args.model,
    group: group ?? null,
    url: args.baseURL,
    system: prepared.effectiveSystem
      ? fingerprintText(prepared.effectiveSystem)
      : null,
    messages: prepared.messagesForUpstream.map((m) => ({
      role: m.role,
      ...fingerprintText(
        m.parts.flatMap((p) => ("text" in p ? [p.text] : [])).join("\n"),
      ),
    })),
    modelParams: prepared.modelParams,
  });

  const collector = createMetaCollector();
  const startedAt = Date.now();
  const buildUsage = makeBuildUsage(prepared, startedAt, Date.now);
  let sawText = false;
  // Counted so a failure can report how far the stream got: an upstream that
  // returned nothing and one truncated mid-reply raise the same error, and
  // only this number tells them apart.
  let streamedChars = 0;
  let streamedReasoning = 0;
  const finishMeta = (
    totalUsage: TotalUsage | undefined,
    finishReason?: string,
  ) =>
    buildFinishMeta({
      prepared,
      collector,
      buildUsage,
      totalUsage,
      speakingCharacterId: body.speakingCharacterId,
      finishReason,
      hasText: sawText,
    });

  if (prepared.stopRequested) {
    timer.end("stopped");
    return createUIMessageStream({
      execute: ({ writer }) => {
        for (const a of prepared.startAlerts) {
          writer.write({ type: "data-alert", data: a, transient: true });
        }
      },
    });
  }

  // The sdk builds the wire body itself, so the billing-group pin cannot ride a
  // body field and ships as X-Group.
  const sdk = createOpenAICompatible({
    name: CHAT_PROVIDER_NAME,
    baseURL: args.baseURL,
    apiKey: args.apiKey,
    // Without stream_options.include_usage the gateway only relays usage when
    // the upstream volunteers it, and most lanes do not.
    ...(args.includeUsage || googleDirect ? { includeUsage: true } : {}),
    headers: { ...(xGroup ? { "X-Group": xGroup } : {}), ...args.extraHeaders },
    fetch: timer.wrapFetch(
      inlineImagesFetch(
        resumableFetch(
          retryToolStep(
            makeUpstreamFetch(
              googleDirect
                ? {
                    ...prepared.bodyMutations,
                    geminiThoughts: { model: args.model },
                  }
                : prepared.bodyMutations,
            ),
          ),
        ),
      ),
    ),
  });

  const result = streamText({
    model: wrapLanguageModel({
      model: sdk.chatModel(args.model),
      middleware: chatReasoningMiddleware(prefill, googleDirect),
    }),
    messages: await convertToModelMessages(prepared.messagesForUpstream),
    system: prepared.effectiveSystem,
    // "Keep system roles as written" leaves system messages inside the history.
    allowSystemInMessages: true,
    ...(tools && toolsLocked ? { tools, toolChoice: "none" as const } : {}),
    ...(tools && !toolsLocked
      ? {
          tools,
          stopWhen: stepCountIs(MAX_TOOL_STEPS),
          // The last step may not call a tool, so a turn always ends in text.
          prepareStep: ({ stepNumber }: { stepNumber: number }) =>
            stepNumber >= MAX_TOOL_STEPS - 1
              ? { toolChoice: "none" as const }
              : undefined,
        }
      : {}),
    maxRetries: 0,
    // Streaming errors arrive OFF the send-promise: useChat's onError never sees
    // them, so this is the only place the real cause can be captured.
    onError: (event) => {
      const detail = extractErrorDetail(event.error);
      const isEmptyStream = detail.message
        .toLowerCase()
        .includes("no output generated");
      logChatDebug("stream.failed", {
        model: args.model,
        group: group ?? null,
        requestId: collector.requestId,
        status: detail.status ?? null,
        code: detail.code ?? null,
        emptyStream: isEmptyStream,
        streamedChars,
        streamedReasoning,
        elapsedMs: Date.now() - startedAt,
        message: detail.message.slice(0, 300),
      });
      timer.end("error", {
        status: detail.status ?? null,
        streamedChars,
        streamedReasoning,
      });
    },
    ...prepared.modelParams,
    providerOptions: prepared.providerOptions,
    ...(args.options.abortSignal
      ? { abortSignal: args.options.abortSignal }
      : {}),
  });

  args.options.abortSignal?.addEventListener(
    "abort",
    () =>
      timer.end("aborted", {
        streamedChars,
        streamedReasoning,
        reason: String(args.options.abortSignal?.reason ?? "").slice(0, 200),
      }),
    { once: true },
  );

  // A body read failing mid-stream reaches only these hooks, never
  // streamText's onError, so the timing and its cause are logged here too.
  function failStream(error: unknown): string {
    const cause =
      error instanceof Error && error.cause != null
        ? String(error.cause).slice(0, 200)
        : null;
    timer.end("error", { cause, streamedChars, streamedReasoning });
    return streamErrorText(error);
  }

  // ai-sdk rejects these terminal promises with AI_NoOutputGeneratedError on a
  // zero-content close; unawaited they land as UNHANDLED rejections.
  void Promise.resolve(result.text).catch(() => {});
  void Promise.resolve(result.finishReason).catch(() => {});

  // A group turn and auto-continue run again with no new user message, and the
  // ai-sdk seeds that run from a COPY of the last assistant message. A fresh id
  // makes the copy a SECOND message, so the previous character's reply renders
  // and persists twice; keeping the id lets the sdk replace its own message.
  const last = args.options.messages.at(-1);
  const responseMessageId =
    last?.role === "assistant" && last.id === args.options.messageId
      ? last.id
      : uid();
  const uiStream = toUIMessageStream({
    stream: result.stream,
    generateMessageId: () => responseMessageId,
    onError: failStream,
    messageMetadata: ({ part }) => {
      if (part.type === "text-delta" && part.text) {
        timer.mark("firstText");
        timer.tickUi();
        sawText = true;
        streamedChars += part.text.length;
      }
      if (part.type === "reasoning-delta" && part.text) {
        timer.mark("firstReasoning");
        timer.tickUi();
        streamedReasoning += part.text.length;
      }
      if (part.type === "finish-step") {
        collector.captureHeaders(part.response.headers);
        return undefined;
      }
      if (part.type === "finish") {
        // A reply that ends because the model hit its cap raises NO error, so
        // "it just cut off" reaches us with nothing recorded anywhere. Log the
        // reason and the size whenever the stop was not a natural one.
        if (part.finishReason && part.finishReason !== "stop") {
          logChatDebug("stream.truncated", {
            model: args.model,
            group: group ?? null,
            requestId: collector.requestId,
            finishReason: part.finishReason,
            streamedChars,
            streamedReasoning,
            maxOutputTokens: prepared.modelParams.maxOutputTokens ?? null,
            outputTokens: part.totalUsage?.outputTokens ?? null,
            elapsedMs: Date.now() - startedAt,
          });
        }
        timer.end("finish", {
          finishReason: part.finishReason ?? null,
          streamedChars,
          streamedReasoning,
          outputTokens: part.totalUsage?.outputTokens ?? null,
        });
        const meta = finishMeta(part.totalUsage, part.finishReason);
        return Object.keys(meta).length > 0 ? meta : undefined;
      }
      return undefined;
    },
  });

  // ALWAYS wrap, even with no start alerts: the raw stream leaks the zero-content
  // AI_NoOutputGeneratedError as an unhandled rejection (vercel/ai#6879).
  return createUIMessageStream({
    onError: failStream,
    execute: ({ writer }) => {
      for (const a of [...prepared.startAlerts, ...toolAlerts]) {
        writer.write({ type: "data-alert", data: a, transient: true });
      }
      if (prepared.webSearch)
        writer.write({
          type: "data-search",
          data: { status: prepared.webSearch },
        });
      writer.merge(uiStream);
    },
  });
}

export function makeRoutingTransport(
  getConvId: () => string | null,
  onSend?: (messages: ChatUIMessage[]) => void,
): ChatTransport<ChatUIMessage> {
  const mediaTransport = new DefaultChatTransport<ChatUIMessage>({
    api: "/api/ai/chat/stream",
    body: () => ({
      model: chatStore.get(chatModelAtom),
      convId: getConvId(),
      group: chatStore.get(chatGroupAtom),
    }),
  });

  return {
    sendMessages: async (sent) => {
      const messages = await readMessageLinks(
        sent.messages,
        sent.trigger,
        getConvId(),
      );
      const options = { ...sent, messages };
      onSend?.(messages);
      const modelId = chatStore.get(chatModelAtom) ?? "";
      if (!isCustomModelId(modelId) && (await isMediaModel(modelId)))
        return mediaTransport.sendMessages(options);
      const custom = isCustomModelId(modelId)
        ? await resolveCustomModel(modelId)
        : null;
      if (custom && custom.type !== "text")
        return customMediaStream({
          ctx: custom.ctx,
          modelId,
          model: custom.model,
          type: custom.type,
          messages: options.messages,
          abortSignal: options.abortSignal,
        });
      const target = await resolveModelTarget(modelId);
      return runClientStream({
        apiKey: target.apiKey,
        baseURL: target.baseURL,
        model: target.model,
        deps: target.deps,
        options,
        getConvId,
        ...(target.tokenizer ? { tokenizer: target.tokenizer } : {}),
        ...(target.extraHeaders ? { extraHeaders: target.extraHeaders } : {}),
        ...(target.isCustom ? {} : { includeUsage: true }),
      });
    },
    reconnectToStream: async () => null,
  };
}
