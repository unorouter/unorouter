import { parseRegexScripts } from "@/lib/ai/chat/regex-scripts";
import { hasJsHandlers, runJsEditTrigger } from "@/lib/ai/chat/plugins/engine";
import {
  extractLuaCodes,
  runLuaEditTrigger,
} from "@/lib/ai/chat/triggers/lua/engine";
import { convTriggerContext } from "@/lib/ai/chat/triggers/run-triggers";
import { parseTriggerScripts } from "@/lib/ai/chat/triggers/vm";
import type { TriggerContext } from "@/lib/ai/chat/triggers/types";
import type { LoadedConvContext } from "@/lib/types";
import type { AssemblerDeps } from "../deps";
import {
  applyRegexScripts,
  collectHistory,
  type StreamMessages,
} from "../transforms";
import { inlineLinkText } from "../link-read";

type Preprocessed = {
  messages: StreamMessages;
  luaCodes: string[];
};

export async function preprocessMessages(
  messages: StreamMessages,
  convCtx: LoadedConvContext | null,
  inlinePdfText: AssemblerDeps["inlinePdfText"],
  vars: Record<string, string>,
  globalVars: Record<string, string>,
): Promise<Preprocessed> {
  const primaryChar = convCtx?.boundCharacters[0]?.character;

  const pdfInlined = inlineLinkText(await inlinePdfText(messages));
  const preset = convCtx?.preset;
  const regexScripts = [
    ...parseRegexScripts(preset?.regexScripts),
    ...parseRegexScripts(primaryChar?.regexScripts),
  ];
  let out =
    regexScripts.length > 0
      ? applyRegexScripts(pdfInlined, regexScripts)
      : pdfInlined;

  const luaCodes = extractLuaCodes([
    ...parseTriggerScripts(preset?.triggers),
    ...parseTriggerScripts(primaryChar?.triggers),
  ]);
  const inputContext = (history: StreamMessages) =>
    convTriggerContext(convCtx, {
      mode: "input",
      vars,
      globalVars,
      history: collectHistory(history),
    });
  if (luaCodes.length > 0) {
    out = await applyEditInput(out, inputContext(out), (ctx, text) =>
      runLuaEditTrigger(luaCodes, "editinput", ctx, text),
    );
  }
  if (hasJsHandlers("input")) {
    out = await applyEditInput(out, inputContext(out), (ctx, text) =>
      runJsEditTrigger("input", ctx, text),
    );
  }

  return { messages: out, luaCodes };
}

// Only the last user message's text parts are editable.
async function applyEditInput(
  messages: StreamMessages,
  editCtx: TriggerContext,
  edit: (ctx: TriggerContext, text: string) => Promise<string>,
): Promise<StreamMessages> {
  const lastUserIdx = messages.findLastIndex((m) => m.role === "user");
  if (lastUserIdx === -1) return messages;

  const m = messages[lastUserIdx];

  const parts = await Promise.all(
    m.parts.map(async (p) =>
      p.type === "text" ? { ...p, text: await edit(editCtx, p.text) } : p,
    ),
  );
  return messages.map((mm, i) => (i === lastUserIdx ? { ...mm, parts } : mm));
}
