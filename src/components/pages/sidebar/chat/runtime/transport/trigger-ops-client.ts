"use client";

import { askScriptNetwork, triggerAlert } from "@/components/ui/trigger-alert";
import type { TriggerOps } from "@/lib/ai/chat/triggers/types";
import { rpc } from "@/lib/rpc";
import { handleElysia } from "@/lib/utils/base";
import { upsertLocalMedia } from "@/lib/db/client/data/media/media";
import { chatModelAtom, chatStore, convIdAtom } from "@/store/chat-store";
import { withUtilityJailbreak } from "@/lib/ai/chat/chatml";
import { parseCustomModelId } from "@/lib/ai/chat/custom-provider-id";
import { resolveAdapter } from "@/lib/ai/providers/registry";
import { runCustomLLM } from "@/components/pages/sidebar/chat/runtime/transport/custom-provider-llm";
import { readConvPresetFor } from "@/lib/db/client/data/chat/chat";

export function makeClientTriggerOps(): TriggerOps {
  return {
    runLLM: async (prompt, aux) => {
      const chatModel = chatStore.get(chatModelAtom) ?? "";
      const preset = aux
        ? await readConvPresetFor(chatStore.get(convIdAtom))
        : null;
      const utility = preset?.utilityModel;
      const model = utility || chatModel;
      const custom = parseCustomModelId(model);
      if (custom) {
        const flags = resolveAdapter(custom.modelKey).roleFlags;
        // Gemini 400s on a request that ends on a model turn.
        const noPrefill = flags.endUserStub && !flags.prefillSupported;
        return runCustomLLM(
          model,
          preset
            ? withUtilityJailbreak(prompt, {
                utilityPrompt: preset.utilityPrompt,
                utilityPrefill: noPrefill ? null : preset.utilityPrefill,
              })
            : prompt,
        );
      }
      return handleElysia(
        await rpc.api.ai.chat["trigger-op"].llm.post({
          prompt: preset ? withUtilityJailbreak(prompt, preset) : prompt,
          model,
          ...(utility && preset?.utilityGroup
            ? { group: preset.utilityGroup }
            : {}),
        }),
      );
    },
    similarity: async (source, values) =>
      handleElysia(
        await rpc.api.ai.chat["trigger-op"].similarity.post({
          source,
          values,
        }),
      ),
    imgGen: async (prompt, negative) => {
      const img = handleElysia(
        await rpc.api.ai.chat["trigger-op"].imggen.post({
          prompt,
          negative,
        }),
      );
      if (!img) return "Error: Image generation failed";
      await upsertLocalMedia({
        id: img.id,
        convId: chatStore.get(convIdAtom),
        mimeType: img.mimeType,
        sizeBytes: img.sizeBytes,
        dataBase64: img.dataBase64,
        r2Key: null,
        r2Url: null,
      });
      return `{{inlay::${img.id}}}`;
    },
    allowNetwork: askScriptNetwork,
    alert: (kind, text, options) => triggerAlert(kind, text, options),
  };
}
