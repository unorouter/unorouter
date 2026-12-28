"use client";

import { jsonArray, rec, safeJsonParse } from "@/lib/utils/base";
import { toast } from "sonner";
import { MyFormInput } from "@/components/elements/form/my-form-input";
import { MyFormKeyedSelect } from "@/components/elements/form/my-form-keyed-select";
import {
  REASONING_EFFORT_KEY,
  REASONING_LEADING_OPTIONS,
} from "../../overrides/form-handler";
import { MyFormSwitch } from "@/components/elements/form/my-form-switch";
import { MyFormTextarea } from "@/components/elements/form/my-form-textarea";
import { TokenEstimate } from "@/components/elements/form/token-estimate";
import { ContextTokensSlider } from "@/components/elements/form/context-tokens-slider";
import { Form, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ModelField } from "@/components/pages/sidebar/chat/overrides/model-fields";
import { ImageStyleTemplatePicker } from "@/components/pages/sidebar/chat/overrides/override-fields";
import { AUTO_GROUP, NONE_VALUE } from "@/lib/config/constants";
import { STARTER_PRESETS } from "@/lib/ai/rp/starter-presets";
import {
  useCreatePresetMutation,
  usePresetsQuery,
  useUpdatePresetMutation,
} from "@/hooks/ai/rp/presets";
import { formDefaults } from "@/lib/validation/helpers";
import {
  samplingPresetFormSchema,
  type SamplingPresetForm,
} from "@/lib/validation/rp-forms";
import { useRpForm } from "@/hooks/ui/use-rp-form";
import { useTranslations } from "next-intl";
import { FormFooter } from "../shared/form-footer";
import { SamplingFields } from "../sampling-fields";
import { TokenizerSelect } from "../tokenizer-select";
import { PromptTemplateEditor } from "./prompt-template-editor";
import { useInvalidToast } from "@/components/elements/form/use-invalid-toast";

type Props = {
  editingId: string | "new";
  onDone: () => void;
};

function parseProviderRouting(raw: string | null | undefined): {
  slugs: string;
  only: boolean;
} {
  const parsed = rec(safeJsonParse<unknown>(raw, null));
  const only = Array.isArray(parsed?.only);
  const list = only ? parsed?.only : parsed?.order;
  const slugs = Array.isArray(list) ? list.map(String).join(", ") : "";
  return { slugs, only };
}

const scriptsJson = (value: unknown) =>
  jsonArray(value).length > 0 ? JSON.stringify(value, null, 2) : "";

// Empty text clears the list; anything else must be a JSON array of objects.
function parseScripts(text: string) {
  if (!text.trim()) return null;
  const parsed = safeJsonParse<unknown>(text, undefined);
  return Array.isArray(parsed) && parsed.every((x) => rec(x))
    ? parsed
    : undefined;
}

function toPresetBody(
  data: SamplingPresetForm,
  scripts: { regexScripts: unknown[] | null; triggers: unknown[] | null },
) {
  const { providersOnly, regexScriptsJson, triggersJson, ...rest } = data;
  const slugs = data.providers
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  // Both sentinels are TRUTHY, so storing them verbatim ships "__none__" upstream
  // as a model name and pins an "auto" lane no channel serves.
  const unset = (v: string) => (v && v !== NONE_VALUE ? v : null);
  const unpinned = (v: string) => (v && v !== AUTO_GROUP ? v : null);
  return {
    ...rest,
    providers:
      slugs.length > 0
        ? JSON.stringify(providersOnly ? { only: slugs } : { order: slugs })
        : null,
    promptTemplate: data.promptTemplate?.trim() ? data.promptTemplate : null,
    reasoningEffort:
      data.reasoningEffort === NONE_VALUE ? null : data.reasoningEffort,
    utilityModel: unset(data.utilityModel),
    utilityPrompt: data.utilityPrompt.trim() ? data.utilityPrompt : null,
    utilityPrefill: data.utilityPrefill.trim() ? data.utilityPrefill : null,
    titleModel: unset(data.titleModel),
    imageModel: unset(data.imageModel),
    utilityGroup: unpinned(data.utilityGroup),
    titleGroup: unpinned(data.titleGroup),
    imageGroup: unpinned(data.imageGroup),
    ...scripts,
  };
}

export function PresetForm(props: Props) {
  const t = useTranslations();
  const presetsQuery = usePresetsQuery();
  const createMut = useCreatePresetMutation();
  const updateMut = useUpdatePresetMutation();

  const editing =
    props.editingId === "new"
      ? null
      : presetsQuery.data?.find((x) => x.id === props.editingId);
  const routing = parseProviderRouting(editing?.providers);
  const formValues = formDefaults(samplingPresetFormSchema, {
    ...(editing ?? {}),
    providers: routing.slugs,
    providersOnly: routing.only,
    promptTemplate: editing?.promptTemplate ?? "",
    postHistoryRole: editing?.postHistoryRole ?? "system",
    reasoningEffort: editing?.reasoningEffort ?? NONE_VALUE,
    streamingEnabled: editing?.streamingEnabled ?? true,
    autoScrollStream: editing?.autoScrollStream ?? true,
    showReasoning: editing?.showReasoning ?? true,
    regexScriptsJson: scriptsJson(editing?.regexScripts),
    triggersJson: scriptsJson(editing?.triggers),
  });
  const form = useRpForm(samplingPresetFormSchema, formValues);
  const onInvalid = useInvalidToast(samplingPresetFormSchema);

  const onSubmit = (data: SamplingPresetForm) => {
    const regexScripts = parseScripts(data.regexScriptsJson);
    const triggers = parseScripts(data.triggersJson);
    if (regexScripts === undefined || triggers === undefined) {
      toast.error(t("RP.PRESET_SCRIPTS_INVALID"));
      return;
    }
    const body = toPresetBody(data, { regexScripts, triggers });
    if (props.editingId === "new") {
      createMut.mutate({ body }, { onSuccess: props.onDone });
    } else {
      updateMut.mutate(
        { id: props.editingId, body },
        { onSuccess: props.onDone },
      );
    }
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
        className="flex flex-col gap-4"
      >
        <MyFormInput
          control={form.control}
          name="name"
          schema={samplingPresetFormSchema}
          label={t("COMMON.NAME")}
        />

        {props.editingId === "new" && (
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">
              {t("RP.STARTER_PRESET_LOAD")}
            </label>
            <Select
              value=""
              onValueChange={(slug) => {
                const sp = STARTER_PRESETS.find((s) => s.slug === slug);
                if (!sp) return;
                form.reset(formDefaults(samplingPresetFormSchema, sp.body));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("RP.STARTER_PRESET_PLACEHOLDER")} />
              </SelectTrigger>
              <SelectContent>
                {STARTER_PRESETS.map((sp) => (
                  <SelectItem key={sp.slug} value={sp.slug}>
                    {t(sp.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {t("RP.STARTER_PRESET_HINT")}
            </p>
          </div>
        )}

        <Tabs defaultValue="basic">
          <TabsList>
            <TabsTrigger value="basic">{t("RP.PRESET_TAB_BASIC")}</TabsTrigger>
            <TabsTrigger value="advanced">
              {t("RP.PRESET_TAB_ADVANCED")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="mt-4">
            <SamplingFields />
            <div className="mt-4 flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium">
                  {t("RP.PRESET_TOKENIZER")}
                </span>
                <TokenizerSelect
                  value={form.watch("tokenizer") ?? ""}
                  onChange={(next) =>
                    form.setValue("tokenizer", next, { shouldDirty: true })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  {t("RP.PRESET_TOKENIZER_HINT")}
                </p>
              </div>
              <MyFormInput
                control={form.control}
                name="chatMemory"
                schema={samplingPresetFormSchema}
                label={t("RP.PRESET_CHAT_MEMORY")}
                type="number"
                description={t("RP.PRESET_CHAT_MEMORY_HINT")}
              />
              <div className="flex flex-col gap-1">
                <FormField
                  control={form.control}
                  name="contextTokens"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("CHAT.OVERRIDES.CONTEXT_TOKENS")}
                      </FormLabel>
                      <ContextTokensSlider
                        value={field.value ?? null}
                        onChange={field.onChange}
                      />
                    </FormItem>
                  )}
                />
                <p className="text-xs text-muted-foreground">
                  {t("CHAT.OVERRIDES.CONTEXT_TOKENS_HINT")}
                </p>
              </div>
              <MyFormSwitch
                control={form.control}
                name="streamingEnabled"
                label={t("RP.PRESET_STREAMING")}
                hint={t("RP.PRESET_STREAMING_HINT")}
              />
              <MyFormSwitch
                control={form.control}
                name="autoScrollStream"
                label={t("RP.PRESET_AUTO_SCROLL_STREAM")}
                hint={t("RP.PRESET_AUTO_SCROLL_STREAM_HINT")}
              />
              <MyFormSwitch
                control={form.control}
                name="showReasoning"
                label={t("RP.PRESET_SHOW_REASONING")}
                hint={t("RP.PRESET_SHOW_REASONING_HINT")}
              />
              <div className="flex flex-col gap-1">
                <MyFormKeyedSelect
                  control={form.control}
                  name="reasoningEffort"
                  label={t("CHAT.OVERRIDES.REASONING_EFFORT")}
                  fallback={NONE_VALUE}
                  optionKeys={REASONING_EFFORT_KEY}
                  leadingOptions={REASONING_LEADING_OPTIONS}
                />
                <p className="text-xs text-muted-foreground">
                  {t("RP.PRESET_REASONING_EFFORT_HINT")}
                </p>
              </div>
              <div className="flex flex-col gap-3 border-t pt-3">
                <MyFormSwitch
                  control={form.control}
                  name="memoryEnabled"
                  label={t("RP.PRESET_MEMORY_ENABLED")}
                />
                <MyFormSwitch
                  control={form.control}
                  name="imageEnabled"
                  label={t("RP.PRESET_IMAGE_ENABLED")}
                />
                <ModelField
                  control={form.control}
                  name="utilityModel"
                  groupName="utilityGroup"
                  labelKey="RP.PRESET_UTILITY_MODEL"
                  hintKey="RP.PRESET_UTILITY_MODEL_HINT"
                />
                <MyFormTextarea
                  control={form.control}
                  name="utilityPrompt"
                  schema={samplingPresetFormSchema}
                  label={t("RP.PRESET_UTILITY_PROMPT")}
                  rows={3}
                  description={t("RP.PRESET_UTILITY_PROMPT_HINT")}
                />
                <MyFormTextarea
                  control={form.control}
                  name="utilityPrefill"
                  schema={samplingPresetFormSchema}
                  label={t("RP.PRESET_UTILITY_PREFILL")}
                  rows={2}
                  description={t("RP.PRESET_UTILITY_PREFILL_HINT")}
                />
                <ModelField
                  control={form.control}
                  name="titleModel"
                  groupName="titleGroup"
                  labelKey="RP.PRESET_TITLE_MODEL"
                  hintKey="RP.PRESET_TITLE_MODEL_HINT"
                />
                <MyFormTextarea
                  control={form.control}
                  name="titlePrompt"
                  schema={samplingPresetFormSchema}
                  label={t("RP.PRESET_TITLE_PROMPT")}
                />
                <MyFormSwitch
                  control={form.control}
                  name="imagePreview"
                  label={t("RP.PRESET_IMAGE_PREVIEW")}
                />
                <MyFormSwitch
                  control={form.control}
                  name="useCharAvatarRef"
                  label={t("RP.PRESET_USE_CHAR_AVATAR_REF")}
                />
                <ModelField
                  image
                  control={form.control}
                  name="imageModel"
                  groupName="imageGroup"
                  labelKey="RP.PRESET_IMAGE_MODEL"
                  hintKey="RP.PRESET_IMAGE_MODEL_HINT"
                />
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">
                      {t("RP.PRESET_IMAGE_PROMPT_INSTRUCTION")}
                    </label>
                    <ImageStyleTemplatePicker
                      onPick={(instruction) =>
                        form.setValue("promptInstruction", instruction, {
                          shouldDirty: true,
                        })
                      }
                    />
                  </div>
                  <MyFormTextarea
                    control={form.control}
                    name="promptInstruction"
                    schema={samplingPresetFormSchema}
                  />
                </div>
              </div>
              <MyFormSwitch
                control={form.control}
                name="isDefault"
                label={t("RP.PRESET_DEFAULT")}
              />
            </div>
          </TabsContent>

          <TabsContent value="advanced" className="mt-4 flex flex-col gap-4">
            <div className="rounded-lg border border-warning/40 bg-warning/5 p-3">
              <p className="text-xs text-muted-foreground">
                {t("RP.PRESET_ADVANCED_WARNING")}
              </p>
            </div>

            <MyFormTextarea
              control={form.control}
              name="mainPrompt"
              schema={samplingPresetFormSchema}
              label={t("RP.PRESET_MAIN_PROMPT")}
              rows={4}
              placeholder={t("RP.PRESET_MAIN_PROMPT_PLACEHOLDER")}
              description={t("RP.PRESET_MAIN_PROMPT_HINT")}
            />
            <TokenEstimate control={form.control} name="mainPrompt" />
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <Label>{t("RP.PRESET_POST_HISTORY")}</Label>
                <Select
                  value={form.watch("postHistoryRole")}
                  onValueChange={(v) => {
                    if (v === "system" || v === "user")
                      form.setValue("postHistoryRole", v, {
                        shouldDirty: true,
                      });
                  }}
                >
                  <SelectTrigger size="sm" className="h-7 w-28 text-xs">
                    <SelectValue>
                      {form.watch("postHistoryRole") === "user"
                        ? t("RP.LOREBOOK_ENTRY_INJECTION_ROLE_USER")
                        : t("RP.LOREBOOK_ENTRY_INJECTION_ROLE_SYSTEM")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="system">
                      {t("RP.LOREBOOK_ENTRY_INJECTION_ROLE_SYSTEM")}
                    </SelectItem>
                    <SelectItem value="user">
                      {t("RP.LOREBOOK_ENTRY_INJECTION_ROLE_USER")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <MyFormTextarea
                control={form.control}
                name="postHistory"
                schema={samplingPresetFormSchema}
                rows={4}
                placeholder={t("RP.PRESET_POST_HISTORY_PLACEHOLDER")}
                description={t("RP.PRESET_POST_HISTORY_HINT")}
              />
              <TokenEstimate control={form.control} name="postHistory" />
            </div>
            <div className="flex flex-col gap-3 rounded-lg border border-border/40 p-3">
              <div className="text-xs font-medium tracking-wide text-foreground uppercase">
                {t("RP.PRESET_PROVIDERS_TITLE")}
              </div>
              <MyFormInput
                control={form.control}
                name="providers"
                schema={samplingPresetFormSchema}
                label={t("RP.PRESET_PROVIDERS")}
                placeholder="novita, deepinfra"
                description={t("RP.PRESET_PROVIDERS_HINT")}
              />
              <MyFormSwitch
                control={form.control}
                name="providersOnly"
                label={t("RP.PRESET_PROVIDERS_ONLY")}
                hint={t("RP.PRESET_PROVIDERS_ONLY_HINT")}
              />
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-border/40 p-3">
              <PromptTemplateEditor
                value={form.watch("promptTemplate") ?? ""}
                onChange={(json) =>
                  form.setValue("promptTemplate", json, { shouldDirty: true })
                }
              />
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-border/40 p-3">
              <div className="text-xs font-medium tracking-wide text-foreground uppercase">
                {t("RP.PRESET_FLAGS_TITLE")}
              </div>
              <p className="text-xs text-muted-foreground">
                {t("RP.PRESET_FLAGS_HINT")}
              </p>
              <MyFormSwitch
                control={form.control}
                name="forceAlternateRoles"
                label={t("RP.PRESET_FORCE_ALTERNATE_ROLES")}
                hint={t("RP.PRESET_FORCE_ALTERNATE_ROLES_HINT")}
              />
              <MyFormSwitch
                control={form.control}
                name="noSystemRole"
                label={t("RP.PRESET_NO_SYSTEM_ROLE")}
                hint={t("RP.PRESET_NO_SYSTEM_ROLE_HINT")}
              />
              <MyFormSwitch
                control={form.control}
                name="mustStartWithUserInput"
                label={t("RP.PRESET_MUST_START_WITH_USER")}
                hint={t("RP.PRESET_MUST_START_WITH_USER_HINT")}
              />
              <MyFormSwitch
                control={form.control}
                name="geminiBlockOff"
                label={t("RP.PRESET_GEMINI_BLOCK_OFF")}
                hint={t("RP.PRESET_GEMINI_BLOCK_OFF_HINT")}
              />
              <MyFormSwitch
                control={form.control}
                name="disableCaching"
                label={t("RP.PRESET_DISABLE_CACHING")}
                hint={t("RP.PRESET_DISABLE_CACHING_HINT")}
              />
              <MyFormSwitch
                control={form.control}
                name="keepReasoning"
                label={t("RP.PRESET_KEEP_REASONING")}
                hint={t("RP.PRESET_KEEP_REASONING_HINT")}
              />
              {form.watch("keepReasoning") && (
                <MyFormInput
                  control={form.control}
                  name="keepReasoningTurns"
                  schema={samplingPresetFormSchema}
                  label={t("RP.PRESET_KEEP_REASONING_TURNS")}
                  type="number"
                  placeholder={t("RP.PRESET_KEEP_REASONING_TURNS_ALL")}
                  description={t("RP.PRESET_KEEP_REASONING_TURNS_HINT")}
                />
              )}
              <MyFormSwitch
                control={form.control}
                name="keepSystemRoles"
                label={t("RP.PRESET_KEEP_SYSTEM_ROLES")}
                hint={t("RP.PRESET_KEEP_SYSTEM_ROLES_HINT")}
              />
              <MyFormTextarea
                control={form.control}
                name="continuePrompt"
                label={t("RP.PRESET_CONTINUE_PROMPT")}
                schema={samplingPresetFormSchema}
                description={t("RP.PRESET_CONTINUE_PROMPT_HINT")}
              />
              <MyFormTextarea
                control={form.control}
                name="impersonatePrompt"
                label={t("RP.PRESET_IMPERSONATE_PROMPT")}
                schema={samplingPresetFormSchema}
                description={t("RP.PRESET_IMPERSONATE_PROMPT_HINT")}
              />
            </div>
            <MyFormTextarea
              control={form.control}
              name="regexScriptsJson"
              schema={samplingPresetFormSchema}
              label={t("RP.PRESET_REGEX_SCRIPTS")}
              rows={6}
              className="font-mono text-xs"
              description={t("RP.PRESET_REGEX_SCRIPTS_HINT")}
            />
            <MyFormTextarea
              control={form.control}
              name="triggersJson"
              schema={samplingPresetFormSchema}
              label={t("RP.PRESET_TRIGGERS")}
              rows={6}
              className="font-mono text-xs"
              description={t("RP.PRESET_TRIGGERS_HINT")}
            />
          </TabsContent>
        </Tabs>

        <FormFooter onCancel={props.onDone} />
      </form>
    </Form>
  );
}
