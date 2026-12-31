"use client";

import type { PricingCatalogDetail } from "@/openapi";
import type { AssemblerDeps } from "@/lib/ai/chat/pipeline/deps";
import type { FreeModelGenerate } from "@/lib/ai/chat/free-model-race";
import { env } from "@/lib/config/env";
import { API_ENDPOINTS } from "@/lib/ai/endpoints";
import { inlinePdfText } from "@/lib/ai/chat/pipeline/pdf-extract";
import { readContextLinks } from "@/components/pages/sidebar/chat/runtime/tools/link-read";
import { handleElysia } from "@/lib/utils/base";
import { MAX_SIMILARITY_VALUES } from "@/lib/validation/chat";
import { toChatML } from "@/lib/ai/chat/chatml";
import { rpc } from "@/lib/rpc";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { makeClientTriggerOps } from "@/components/pages/sidebar/chat/runtime/transport/trigger-ops-client";

async function fetchModelInfo(
  model: string,
): Promise<PricingCatalogDetail | undefined> {
  if (!model) return undefined;
  try {
    // Unwrapped like useModelDetailQuery, which shares this key.
    const detail = await getQueryClient().query({
      queryKey: queryKeys.pricingModel(model),
      queryFn: async () =>
        handleElysia(
          await rpc.api.models.pricing.detail.get({ query: { model } }),
        ),
      staleTime: 5 * 60 * 1000,
    });
    return detail ?? undefined;
  } catch {
    return undefined;
  }
}

const runUtilityLLM: FreeModelGenerate = async (model, opts) => {
  const prompt =
    opts.systemPrompt || opts.prefill
      ? toChatML([
          ...(opts.systemPrompt
            ? [{ role: "system" as const, content: opts.systemPrompt }]
            : []),
          { role: "user", content: opts.prompt },
          ...(opts.prefill
            ? [{ role: "assistant" as const, content: opts.prefill }]
            : []),
        ])
      : opts.prompt;
  const text = handleElysia(
    await rpc.api.ai.chat["trigger-op"].llm.post({
      prompt,
      model,
      ...(opts.group ? { group: opts.group } : {}),
    }),
  );
  return { text };
};

export function buildDefaultClientDeps(): Omit<AssemblerDeps, "utilityTarget"> {
  return {
    getModelInfo: fetchModelInfo,
    upstreamTarget: {
      endpoint: API_ENDPOINTS.chatCompletions,
      url: `${env.apiUrl}${API_ENDPOINTS.chatCompletions}`,
    },
    inlinePdfText,
    readContextLinks,
    webSearch: async (args) => {
      if (!args.lastUserText) return { block: null, quotaSpent: false };
      const data = handleElysia(
        await rpc.api.ai.chat["web-search"].post({
          text: args.lastUserText,
          engine: args.settings?.webSearchEngine,
          contextSize: args.settings?.webSearchContextSize,
        }),
      );
      if (data.quotaSpent)
        void getQueryClient().invalidateQueries({
          queryKey: queryKeys.webSearchStatus(),
        });
      return data;
    },
    runUtilityLLM,
    retrieveSemantic: async (_apiKey, query, candidates, opts) => {
      if (candidates.length === 0) return [];
      try {
        const rank = async (values: string[]) =>
          handleElysia(
            await rpc.api.ai.chat["trigger-op"].similarity.post({
              source: query,
              values,
            }),
          );
        // Scores of two calls never compare, so each batch sends its best
        // entries into one last ranking.
        let pool = candidates.map((c) => c.text);
        while (pool.length > MAX_SIMILARITY_VALUES) {
          const best: string[] = [];
          for (let i = 0; i < pool.length; i += MAX_SIMILARITY_VALUES)
            best.push(
              ...(await rank(pool.slice(i, i + MAX_SIMILARITY_VALUES))).slice(
                0,
                opts.topK,
              ),
            );
          pool = best;
        }
        const ranked = await rank(pool);
        const idsByText = new Map<string, string[]>();
        for (const c of candidates) {
          const list = idsByText.get(c.text);
          if (list) list.push(c.id);
          else idsByText.set(c.text, [c.id]);
        }
        return ranked.slice(0, opts.topK).map((text) => ({
          id: idsByText.get(text)?.shift() ?? text,
          text,
        }));
      } catch {
        return [];
      }
    },
    triggerOps: () => makeClientTriggerOps(),
  };
}
