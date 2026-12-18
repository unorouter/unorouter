type ChatMLMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

const STARTER = "<|im_start|>";
const SEPARATOR = "<|im_sep|>";
const ENDER = "<|im_end|>";

export function parseChatML(data: string): ChatMLMessage[] | null {
  const trimmed = data.trim();
  if (!trimmed.startsWith(STARTER)) return null;

  return trimmed
    .split(STARTER)
    .filter((f) => f !== "")
    .map((v) => {
      let role: ChatMLMessage["role"] = "user";
      if (v.startsWith(`user${SEPARATOR}`)) {
        role = "user";
        v = v.substring(4 + SEPARATOR.length);
      } else if (v.startsWith(`system${SEPARATOR}`)) {
        role = "system";
        v = v.substring(6 + SEPARATOR.length);
      } else if (v.startsWith(`assistant${SEPARATOR}`)) {
        role = "assistant";
        v = v.substring(9 + SEPARATOR.length);
      } else if (v.startsWith("user ") || v.startsWith("user\n")) {
        role = "user";
        v = v.substring(5);
      } else if (v.startsWith("system ") || v.startsWith("system\n")) {
        role = "system";
        v = v.substring(7);
      } else if (v.startsWith("assistant ") || v.startsWith("assistant\n")) {
        role = "assistant";
        v = v.substring(10);
      }
      v = v.trim();
      if (v.endsWith(ENDER)) v = v.substring(0, v.length - ENDER.length);
      v = v.replace(/<Thoughts>(.+)<\/Thoughts>/gms, "");
      return { role, content: v };
    });
}

export function toChatML(messages: ChatMLMessage[]): string {
  return messages
    .map((m) => `${STARTER}${m.role}${SEPARATOR}${m.content}${ENDER}`)
    .join("");
}

export type UtilityJailbreak = {
  utilityPrompt?: string | null;
  utilityPrefill?: string | null;
};

// The preset's utility prompt goes first and its prefill last, so a model that
// refuses bare tasks gets the same jailbreak slot the chat has.
export function withUtilityJailbreak(
  prompt: string,
  jb: UtilityJailbreak,
): string {
  const system = jb.utilityPrompt?.trim();
  const prefill = jb.utilityPrefill?.trim();
  if (!system && !prefill) return prompt;
  return toChatML([
    ...(system ? [{ role: "system" as const, content: system }] : []),
    ...(parseChatML(prompt) ?? [{ role: "user" as const, content: prompt }]),
    ...(prefill ? [{ role: "assistant" as const, content: prefill }] : []),
  ]);
}

export function utilityOpts<T extends { systemPrompt: string }>(
  opts: T,
  jb: UtilityJailbreak,
): T & { prefill?: string } {
  const system = jb.utilityPrompt?.trim();
  const prefill = jb.utilityPrefill?.trim();
  return {
    ...opts,
    systemPrompt: [system, opts.systemPrompt].filter(Boolean).join("\n\n"),
    ...(prefill ? { prefill } : {}),
  };
}
