"use client";

import { generateText } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { parseChatML } from "@/lib/ai/chat/chatml";
import {
  normalizeBaseUrl,
  parseCustomModelId,
} from "@/lib/ai/chat/custom-provider-id";
import {
  makeUpstreamFetch,
  type BodyMutations,
} from "@/lib/ai/chat/provider-mutations";
import { customProviderStore } from "@/lib/db/client/data/rp/custom-providers";
import type { CustomProviderRow } from "@/lib/db/schema/rows";

export function makeProvider(
  provider: CustomProviderRow,
  relay: boolean,
  mutations?: BodyMutations,
) {
  const target = normalizeBaseUrl(provider.baseUrl);
  return createOpenAICompatible({
    name: "custom",
    baseURL: relay
      ? `${window.location.origin}/api/ai/chat/custom-forward`
      : target,
    apiKey: provider.apiKey,
    ...(relay ? { headers: { "x-proxy-target": target } } : {}),
    fetch: makeUpstreamFetch(mutations),
  });
}

export async function runCustomLLM(
  modelId: string,
  prompt: string,
): Promise<string> {
  const parsed = parseCustomModelId(modelId);
  if (!parsed) throw new Error("invalid custom model id");
  const provider = await customProviderStore.get(parsed.providerId);
  if (!provider) throw new Error("custom provider not found");
  const result = await generateText({
    model: makeProvider(provider, provider.proxy === true).chatModel(
      parsed.modelKey,
    ),
    messages: parseChatML(prompt) ?? [{ role: "user", content: prompt }],
    allowSystemInMessages: true,
    maxRetries: 1,
  });
  if (!result.text) throw new Error("empty response");
  return result.text;
}
