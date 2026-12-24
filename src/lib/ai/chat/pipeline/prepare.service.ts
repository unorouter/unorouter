import { modelCost } from "@/lib/api/pricing";
import type { StreamOverrides } from "@/lib/validation/chat";
import type { LoadedConvContext } from "@/lib/types";
import type { AssemblerDeps } from "./deps";
import type { StreamMessages } from "./transforms";
import {
  activeTokenizerState,
  setActiveTokenizer,
  isTokenizerRef,
  tokenizerRefForModel,
  type TokenizerRef,
} from "@/lib/ai/chat/tokenizer";
import { parseStringMap } from "@/lib/utils/base";
import { resolveContext } from "./stages/resolve-context";
import { preprocessMessages } from "./stages/preprocess";
import { assemblePrompt } from "./stages/assemble-prompt";
import { transformRoles } from "./stages/role-transform";
import {
  buildBodyMutations,
  buildDebugSnapshot,
  buildModelParams,
  buildProviderOptions,
  buildWritebacks,
} from "./stages/build-body";

export type StreamBody = {
  model: string;
  messages: StreamMessages;
  convId?: string | null;
  webSearch?: boolean;
  group?: string | null;
  overrides?: StreamOverrides;
  chatContext?: LoadedConvContext;
  globalVars?: string | null;
  speakingCharacterId?: string | null;
  messageTimes?: Record<string, number>;
  tokenizer?: TokenizerRef;
  clientEnv?: {
    viewportW?: number;
    viewportH?: number;
    locale?: string;
    timeZone?: string;
  };
};

export type PreparedChatRequest = Awaited<
  ReturnType<typeof prepareChatRequest>
>;

function throwIfAborted(signal: AbortSignal | undefined) {
  if (signal?.aborted) {
    throw signal.reason instanceof Error
      ? signal.reason
      : new DOMException("Aborted", "AbortError");
  }
}

export async function prepareChatRequest(
  apiKey: string,
  body: StreamBody,
  userId: number,
  deps: AssemblerDeps,
  abortSignal?: AbortSignal,
) {
  throwIfAborted(abortSignal);
  const presetTokenizer = body.chatContext?.preset?.tokenizer;
  const activeTokenizer = tokenizerRefForModel(
    (isTokenizerRef(presetTokenizer) && presetTokenizer !== "auto"
      ? presetTokenizer
      : undefined) || body.tokenizer,
    body.model,
  );
  await setActiveTokenizer(activeTokenizer);
  const tokenizerState = activeTokenizerState();

  throwIfAborted(abortSignal);
  const context = await resolveContext(apiKey, body, userId, deps);
  const convCtx = context.convCtx;
  const searchSystemMessage = context.searchSystemMessage;

  const modelInfo = await deps.getModelInfo(body.model);
  throwIfAborted(abortSignal);
  const vars = parseStringMap(convCtx?.settings.vars);
  const { messages, luaCodes } = await preprocessMessages(
    body.messages,
    convCtx,
    deps.inlinePdfText,
    vars,
    parseStringMap(body.globalVars),
  );

  throwIfAborted(abortSignal);
  const prompt = await assemblePrompt(
    apiKey,
    body,
    convCtx,
    messages,
    searchSystemMessage,
    modelInfo,
    deps,
    vars,
  );

  throwIfAborted(abortSignal);
  const {
    messagesForUpstream,
    effectiveSystem,
    deepSeekReasoningContent,
    moonshotPartial,
    autoFlags,
  } = await transformRoles(
    body.model,
    prompt.assembled,
    prompt.historyMessages,
    luaCodes,
    convCtx,
  );

  const { varsWriteback, globalVarsWriteback } = buildWritebacks(
    prompt.assembled,
    convCtx?.settings.vars,
    prompt.globalVarsIn,
  );

  const wireModelParams = buildModelParams(
    prompt.assembled,
    prompt.effectiveMaxOutputTokens,
    modelInfo,
  );
  const wireProviderOptions = buildProviderOptions(
    prompt.assembled,
    autoFlags,
    modelInfo,
  );

  return {
    estimateCost: (inputTokens: number, outputTokens: number) =>
      modelCost(modelInfo, inputTokens, outputTokens),
    effectiveSystem,
    messagesForUpstream,
    modelParams: wireModelParams,
    providerOptions: wireProviderOptions,
    streamingEnabled: prompt.assembled.streamingEnabled,
    memory: prompt.memory,
    varsWriteback,
    globalVarsWriteback,
    debugRequestSnapshot: buildDebugSnapshot(
      body,
      effectiveSystem,
      messagesForUpstream,
      deps.upstreamTarget,
      prompt.assembled,
      autoFlags,
      modelInfo,
      prompt.historyStats,
      tokenizerState,
      { modelParams: wireModelParams, providerOptions: wireProviderOptions },
    ),
    bodyMutations: buildBodyMutations(
      prompt.assembled,
      autoFlags,
      modelInfo,
      deepSeekReasoningContent,
      moonshotPartial,
    ),
    startAlerts: prompt.startAlerts,
    webSearch: context.webSearch,
    stopRequested: prompt.stopRequested,
  };
}
