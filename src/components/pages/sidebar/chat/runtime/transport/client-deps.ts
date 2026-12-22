"use client";

import { generateText, embed, embedMany } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { AssemblerDeps } from "@/lib/ai/chat/pipeline/deps";
import type { FreeModelGenerate } from "@/lib/ai/chat/free-model-race";
import { normalizeBaseUrl } from "@/lib/ai/chat/custom-provider-id";
import { inlinePdfText } from "@/lib/ai/chat/pipeline/pdf-extract";
import { readContextLinks } from "@/components/pages/sidebar/chat/runtime/tools/link-read";
import { cosineSimilarity } from "@/lib/utils/base";
import {
  makeUpstreamFetch,
  type BodyMutations,
} from "@/lib/ai/chat/provider-mutations";
import { makeClientTriggerOps } from "@/components/pages/sidebar/chat/runtime/transport/trigger-ops-client";
import type { CustomProviderRow } from "@/lib/db/schema/rows";
import { resolveAdapter } from "@/lib/ai/providers/registry";

function makeProvider(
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

export function buildClientDeps(provider: CustomProviderRow): AssemblerDeps {
  // The forward route only relays chat completions and the model list.
  const sdk = makeProvider(provider, false);
  const chatSdk = makeProvider(provider, provider.proxy === true);
  const firstModel = provider.models[0]?.key;

  const generate: FreeModelGenerate = (modelName, opts) => {
    const flags = resolveAdapter(modelName).roleFlags;
    // Gemini 400s on a request that ends on a model turn.
    const prefill =
      flags.endUserStub && !flags.prefillSupported ? undefined : opts.prefill;
    return generateText({
      model: chatSdk.chatModel(modelName),
      system: opts.systemPrompt,
      messages: [
        { role: "user", content: opts.prompt },
        ...(prefill ? [{ role: "assistant" as const, content: prefill }] : []),
      ],
      maxOutputTokens: opts.maxOutputTokens,
      maxRetries: 0,
      ...(opts.abortSignal ? { abortSignal: opts.abortSignal } : {}),
    });
  };

  const baseUrl = normalizeBaseUrl(provider.baseUrl);
  return {
    getModelInfo: async () => undefined,
    upstreamTarget: {
      endpoint: "/chat/completions",
      url: `${baseUrl}/chat/completions`,
    },
    inlinePdfText,
    readContextLinks,
    webSearch: async () => ({ block: null, quotaSpent: false }),
    runUtilityLLM: generate,
    retrieveSemantic: async (_apiKey, query, candidates, opts) => {
      if (!firstModel || candidates.length === 0) return [];
      try {
        const model = sdk.embeddingModel(firstModel);
        const [{ embedding: q }, { embeddings: cand }] = await Promise.all([
          embed({ model, value: query }),
          embedMany({ model, values: candidates.map((c) => c.text) }),
        ]);
        return candidates
          .map((c, i) => ({
            id: c.id,
            text: c.text,
            score: cosineSimilarity(q, cand[i]),
          }))
          .filter((x) => x.score >= 0.2)
          .sort((a, b) => b.score - a.score)
          .slice(0, opts.topK)
          .map((x) => ({ id: x.id, text: x.text }));
      } catch {
        return [];
      }
    },
    triggerOps: () => makeClientTriggerOps(),
  };
}
