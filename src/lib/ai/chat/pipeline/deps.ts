import type { PricingCatalogDetail } from "@/openapi";
import type { LoadedConvContext } from "@/lib/types";
import type { TriggerOps } from "@/lib/ai/chat/triggers/types";
import type { FreeModelGenerate } from "@/lib/ai/chat/free-model-race";
import type { StreamMessages } from "./transforms";

export type InlayImage = {
  id: string;
  dataBase64: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
};
type SemanticHit = { id: string; text: string };

type ConvSettings = LoadedConvContext["settings"];

export type WebSearchOutcome = { block: string | null; quotaSpent: boolean };

export type AssemblerDeps = {
  getModelInfo: (model: string) => Promise<PricingCatalogDetail | undefined>;

  upstreamTarget?: { endpoint: string; url: string };

  inlinePdfText: (messages: StreamMessages) => Promise<StreamMessages>;

  // Appends the text of the pages linked in a character card or author's note.
  readContextLinks: (text: string) => Promise<string>;

  // Absent where search never runs, such as a custom provider.
  webSearch?: (args: {
    apiKey: string;
    lastUserText: string | null;
    settings: ConvSettings | undefined;
  }) => Promise<WebSearchOutcome>;

  runUtilityLLM: FreeModelGenerate;

  // The utility model can sit on another provider than the chat model.
  utilityTarget: (
    modelId: string,
  ) => Promise<{ model: string; deps: Pick<AssemblerDeps, "runUtilityLLM"> }>;

  retrieveSemantic: (
    apiKey: string,
    query: string,
    candidates: { id: string; text: string }[],
    opts: { topK: number },
  ) => Promise<SemanticHit[]>;

  triggerOps: () => TriggerOps;
};
