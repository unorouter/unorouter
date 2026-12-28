import { risuUnescape } from "@/lib/ai/chat/macros";
import { hasJsHandlers, runJsEditTrigger } from "@/lib/ai/chat/plugins/engine";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { runLuaEditTrigger } from "@/lib/ai/chat/triggers/lua/engine";
import { convTriggerContext } from "@/lib/ai/chat/triggers/run-triggers";
import type { TriggerContext } from "@/lib/ai/chat/triggers/types";
import type { LoadedConvContext } from "@/lib/types";
import type { AssembledSystem } from "../../prompt/assembler.service";
import { resolveChatRange } from "../../prompt/template";
import { resolveAdapter } from "@/lib/ai/providers/registry";
import type { ModelRoleFlags } from "@/lib/ai/providers/types";
import {
  appendPrefill,
  appendReasoningPrefill,
  appendUserStub,
  collectHistory,
  demoteLateSystem,
  dropEmptyMessages,
  dropFailedAssistantTurns,
  mergeAlternateRoles,
  mkMsg,
  prependUserStub,
  stripReasoningParts,
  stripSystemRole,
  textOf,
  unescapeMessages,
  type StreamMessages,
} from "../transforms";

type RoleTransformed = {
  messagesForUpstream: StreamMessages;
  effectiveSystem: string | undefined;
  deepSeekReasoningContent: string | undefined;
  moonshotPartial: boolean;
  autoFlags: ModelRoleFlags;
};

export async function transformRoles(
  model: string,
  assembled: AssembledSystem,
  historyMessages: StreamMessages,
  luaCodes: string[],
  convCtx: LoadedConvContext | null,
): Promise<RoleTransformed> {
  const autoFlags = resolveAdapter(model).roleFlags;
  const keepSystem = assembled.flags.keepSystemRoles;
  const noSystemRole =
    assembled.flags.noSystemRole || (!autoFlags.fullSystem && !keepSystem);
  const forceAlternateRoles =
    assembled.flags.forceAlternateRoles || autoFlags.alternateRoles;
  const mustStartWithUserInput =
    assembled.flags.mustStartWithUserInput || autoFlags.userStub;
  // Gemini rejects a trailing assistant, so its prefill stays in the transcript and the stub closes.
  const mustEndWithUserInput =
    autoFlags.endUserStub && !(assembled.prefill && autoFlags.prefillSupported);

  let processedMessages = walkTemplate(
    assembled,
    historyMessages,
    noSystemRole,
  );

  const effectiveSystem =
    noSystemRole || assembled.system == null
      ? undefined
      : risuUnescape(assembled.system);

  const deepSeekReasoningContent = autoFlags.deepSeekThinkingInput
    ? collectTrailingReasoning(processedMessages)
    : undefined;

  const prefillText = openThinkForPrefill(
    assembled.prefill,
    autoFlags.prefillOpensThink,
  );

  processedMessages = dropFailedAssistantTurns(processedMessages);
  processedMessages = stripReasoningParts(
    processedMessages,
    assembled.flags.keepReasoning,
    assembled.flags.keepReasoningTurns,
  );
  if (noSystemRole) processedMessages = stripSystemRole(processedMessages);
  if (!keepSystem) processedMessages = demoteLateSystem(processedMessages);
  processedMessages = dropEmptyMessages(processedMessages);
  if (prefillText && !prefillEmitted(assembled)) {
    processedMessages = appendPrefill(processedMessages, prefillText);
  } else if (prefillText && prefillText !== assembled.prefill) {
    processedMessages = retagEmittedPrefill(
      processedMessages,
      assembled.prefill!,
      prefillText,
    );
  }
  if (forceAlternateRoles)
    processedMessages = mergeAlternateRoles(processedMessages);
  if (mustStartWithUserInput)
    processedMessages = prependUserStub(processedMessages);
  if (mustEndWithUserInput)
    processedMessages = appendUserStub(processedMessages);
  // A history that already ends on the model is a continue, which has no
  // fresh reasoning to seed.
  // A model that rejects a trailing assistant (Gemini) cannot take a seeded reasoning turn either.
  const trailingAssistantRejected =
    autoFlags.endUserStub && !autoFlags.prefillSupported;
  const reasoningPrefill =
    !trailingAssistantRejected &&
    (processedMessages.at(-1)?.role !== "assistant" || prefillText)
      ? assembled.reasoningPrefill
      : undefined;
  if (reasoningPrefill)
    processedMessages = appendReasoningPrefill(
      processedMessages,
      reasoningPrefill,
    );

  const requestContext = () =>
    convTriggerContext(convCtx, {
      mode: "request",
      vars: assembled.vars.vars,
      globalVars: assembled.vars.globalVars ?? {},
      history: collectHistory(historyMessages),
    });
  if (luaCodes.length > 0) {
    processedMessages = await applyRequestEdit(
      processedMessages,
      requestContext(),
      (ctx, f) => runLuaEditTrigger(luaCodes, "editrequest", ctx, f),
    );
  }
  if (hasJsHandlers("request")) {
    processedMessages = await applyRequestEdit(
      processedMessages,
      requestContext(),
      (ctx, f) => runJsEditTrigger("request", ctx, f),
    );
  }

  logChatDebug("assembly.shape", {
    model,
    flags: {
      noSystemRole,
      forceAlternateRoles,
      mustStartWithUserInput,
      mustEndWithUserInput,
    },
    cards: assembled.promptParts
      .map((p) => (p.kind === "message" ? p.role[0] : "H"))
      .join(""),
    historyIn: historyMessages.length,
    systemHoisted: effectiveSystem != null,
    prefill: !!assembled.prefill,
    presetId: assembled.presetId ?? null,
    prefillChars: assembled.prefill?.length ?? 0,
    reasoningPrefillChars: reasoningPrefill?.length ?? 0,
    lastFrom:
      processedMessages.at(-1)?.role !== "assistant"
        ? null
        : reasoningPrefill
          ? "reasoningPrefill"
          : prefillText
            ? "prefill"
            : "history",
    extraBodyKeys: Object.keys(assembled.extraBody ?? {}).join(","),
    rolesOut: processedMessages.map((m) => m.role).join(","),
  });

  return {
    messagesForUpstream: unescapeMessages(processedMessages),
    effectiveSystem,
    deepSeekReasoningContent,
    moonshotPartial: !!reasoningPrefill && /kimi|moonshot/i.test(model),
    autoFlags,
  };
}

function walkTemplate(
  assembled: AssembledSystem,
  historyMessages: StreamMessages,
  noSystemRole: boolean,
): StreamMessages {
  const parts = assembled.promptParts;
  let lead = 0;
  if (!noSystemRole) {
    for (; lead < parts.length; lead++) {
      const p = parts[lead];
      if (p.kind !== "message" || p.role !== "system") break;
    }
  }
  const out: StreamMessages = [];
  let hadChat = false;
  for (let i = lead; i < parts.length; i++) {
    const p = parts[i];
    if (p.kind === "message") {
      out.push(mkMsg(p.role, p.text));
      continue;
    }
    hadChat = true;
    const range = resolveChatRange(
      p.rangeStart,
      p.rangeEnd,
      historyMessages.length,
    );
    out.push(...historyMessages.slice(range.start, range.end));
  }
  if (!hadChat) out.push(...historyMessages);
  return out;
}

function collectTrailingReasoning(
  messages: StreamMessages,
): string | undefined {
  const last = messages[messages.length - 1];
  if (last?.role !== "assistant" || !Array.isArray(last.parts))
    return undefined;
  const thoughts = last.parts
    .filter((p) => p.type === "reasoning")
    .map((p) => p.text)
    .filter((t) => typeof t === "string" && t.length > 0);
  return thoughts.length > 0 ? thoughts.join("\n") : undefined;
}

// Tag the prefill STRING, not the appended message: merge folds a doubled trailing assistant.
function openThinkForPrefill(
  prefill: string | undefined,
  enabled: boolean,
): string | undefined {
  if (!prefill || !enabled) return prefill;
  const open = prefill.lastIndexOf("<think>");
  if (open !== -1 && !prefill.includes("</think>", open)) return prefill;
  return `<think>\n${prefill}`;
}

// A prefill emitted as a template card skips appendPrefill, so retag it in place.
function retagEmittedPrefill(
  messages: StreamMessages,
  rawPrefill: string,
  tagged: string,
): StreamMessages {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "assistant" || !Array.isArray(m.parts)) continue;
    const idx = m.parts.findIndex(
      (p) => p.type === "text" && p.text === rawPrefill,
    );
    if (idx === -1) continue;
    const parts = m.parts.map((p, j) =>
      j === idx ? { ...p, text: tagged } : p,
    );
    return messages.map((msg, j) => (j === i ? { ...msg, parts } : msg));
  }
  return messages;
}

function prefillEmitted(assembled: AssembledSystem): boolean {
  return assembled.promptParts.some(
    (p) =>
      p.kind === "message" &&
      p.role === "assistant" &&
      p.text === assembled.prefill,
  );
}

type FormatedMessage = { role: string; content: string };

async function applyRequestEdit(
  messages: StreamMessages,
  editCtx: TriggerContext,
  run: (
    ctx: TriggerContext,
    formated: FormatedMessage[],
  ) => Promise<FormatedMessage[]>,
): Promise<StreamMessages> {
  const formated: FormatedMessage[] = messages.map((m) => ({
    role: m.role,
    content: textOf(m.parts),
  }));
  const before = formated.map((f) => f.content);
  const edited = await run(editCtx, formated);
  if (!Array.isArray(edited) || edited.length !== formated.length)
    return messages;
  return messages.map((m, i) =>
    edited[i] &&
    typeof edited[i].content === "string" &&
    edited[i].content !== before[i]
      ? { ...m, parts: [{ type: "text" as const, text: edited[i].content }] }
      : m,
  );
}
