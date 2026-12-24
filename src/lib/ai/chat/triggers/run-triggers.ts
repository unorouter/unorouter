import type { HistoryTurn } from "@/lib/ai/chat/macros";
import {
  makeTriggerContext,
  parseTriggerScripts,
  runTriggers,
} from "@/lib/ai/chat/triggers/vm";
import type {
  TriggerContext,
  TriggerLore,
  TriggerOps,
} from "@/lib/ai/chat/triggers/types";
import type { LoadedConvContext } from "@/lib/types";
import { expandMacros, type MacroScope } from "@/lib/ai/chat/macros";

type StartTriggerResult = {
  extraSystemPrompt: string;
  stopSending: boolean;
  alerts: { kind: string; text: string }[];
};

// Script writes land in `args.vars`; everything else is the script's own copy.
export function convTriggerContext(
  convCtx: LoadedConvContext | null | undefined,
  args: Pick<TriggerContext, "mode" | "vars" | "globalVars" | "ops"> & {
    history: HistoryTurn[];
  },
): TriggerContext {
  const primary = convCtx?.boundCharacters[0]?.character;
  const lore: TriggerLore[] = (convCtx?.lbEntries ?? []).map((e) => ({
    id: e.id,
    comment: e.comment ?? "",
    content: e.content,
    key: e.keys.join(","),
    alwaysActive: !!e.constant,
  }));
  const charName = primary?.name ?? "Assistant";
  const userName = convCtx?.persona?.name ?? "User";
  const charDesc = primary?.description ?? "";
  const personaDesc = convCtx?.persona?.description ?? "";

  const macroScope: MacroScope = {
    user: userName,
    char: charName,
    user_description: personaDesc,
    char_description: charDesc,
    scenario: primary?.scenario ?? "",
    personality: primary?.personality ?? "",
    vars: args.vars,
    globalVars: args.globalVars,
    tempVars: {},
    history: args.history,
  };

  return makeTriggerContext({
    mode: args.mode,
    vars: args.vars,
    globalVars: args.globalVars,
    chat: args.history.map((h) => ({ role: h.role, data: h.text })),
    charDesc,
    personaDesc,
    authorNote: convCtx?.settings.authorNote ?? "",
    lore,
    parse: (s) => (s.includes("{{") ? expandMacros(s, macroScope) : s),
    charName,
    userName,
    firstMessage: primary?.firstMessage ?? undefined,
    ops: args.ops,
  });
}

export async function runStartTriggers(
  convCtx: LoadedConvContext,
  vars: Record<string, string>,
  globalVars: Record<string, string>,
  history: HistoryTurn[],
  ops?: TriggerOps,
): Promise<StartTriggerResult> {
  const primary = convCtx.boundCharacters[0]?.character;
  const scripts = [
    ...parseTriggerScripts(convCtx.preset?.triggers),
    ...parseTriggerScripts(primary?.triggers),
  ];
  if (scripts.length === 0) {
    return { extraSystemPrompt: "", stopSending: false, alerts: [] };
  }

  const serverAlerts: { kind: string; text: string }[] = [];
  const wrappedOps: TriggerOps = {
    ...ops,
    alert: async (kind, text) => {
      if (kind === "normal" || kind === "error")
        serverAlerts.push({ kind, text });
      return "";
    },
  };

  const ctx = convTriggerContext(convCtx, {
    mode: "start",
    vars,
    globalVars,
    history,
    ops: wrappedOps,
  });

  await runTriggers(scripts, "start", ctx);
  const sys = [
    ctx.additionalSysPrompt.start,
    ctx.additionalSysPrompt.historyend,
    ctx.additionalSysPrompt.promptend,
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    extraSystemPrompt: sys,
    stopSending: !!ctx.stopSending,
    alerts: serverAlerts,
  };
}
