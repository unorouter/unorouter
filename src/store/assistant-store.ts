import { atomWithStorage } from "jotai/utils";

export type AssistantSettings = {
  instructions: string;
  prefill: string;
  hideNames: boolean;
  model?: { model: string; group: string | null } | null;
};

export const assistantSettingsAtom = atomWithStorage<AssistantSettings>(
  "assistant-settings",
  { instructions: "", prefill: "", hideNames: false },
);
