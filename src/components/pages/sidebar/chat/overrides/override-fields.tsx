"use client";

import { MyFormCombobox } from "@/components/elements/form/my-form-combobox";
import { MyFormEntitySelect } from "@/components/elements/form/my-form-entity-select";
import { MyFormKeyedSelect } from "@/components/elements/form/my-form-keyed-select";
import { MyFormTextarea } from "@/components/elements/form/my-form-textarea";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InfoPopover } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { ContextTokensSlider } from "@/components/elements/form/context-tokens-slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCharactersQuery } from "@/hooks/ai/rp/characters";
import { useLorebooksQuery } from "@/hooks/ai/rp/lorebooks";
import { usePersonasQuery } from "@/hooks/ai/rp/personas";
import { usePresetsQuery } from "@/hooks/ai/rp/presets";
import { useVoicePresetsQuery } from "@/hooks/ai/voice-hook";
import { ModelField } from "@/components/pages/sidebar/chat/overrides/model-fields";
import { IMAGE_STYLE_TEMPLATES } from "@/lib/ai/chat/image-style-templates";
import {
  DEFAULT_CHAT_MEMORY,
  MAX_CHAT_MEMORY,
  NONE_VALUE,
  type TranslationKey,
} from "@/lib/config/constants";
import { clamp } from "@/lib/utils/base";
import { parseExtraBody } from "@/lib/validation/chat";
import {
  conversationOverridesFormSchema,
  type ConversationOverridesForm,
} from "@/lib/validation/rp-forms";
import { focusMemoryFieldAtom } from "@/store/chat-store";
import { useAtom } from "jotai";
import { useTranslations } from "next-intl";
import { useFormContext, type Control } from "react-hook-form";
import {
  REASONING_EFFORT_KEY,
  REASONING_LEADING_OPTIONS,
  WEB_SEARCH_CONTEXT_KEY,
  WEB_SEARCH_ENGINE_KEY,
} from "./form-handler";

export function OverridesBindingFields(props: {
  control: Control<ConversationOverridesForm>;
}) {
  const t = useTranslations();
  const charactersQuery = useCharactersQuery();
  const personasQuery = usePersonasQuery();
  const lorebooksQuery = useLorebooksQuery();
  const presetsQuery = usePresetsQuery();

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <MyFormEntitySelect
          control={props.control}
          name="personaId"
          label={t("CHAT.OVERRIDES.PERSONA")}
          noneLabel={t("CHAT.OVERRIDES.NONE")}
          options={personasQuery.data?.map((p) => ({
            id: p.id,
            name: p.title ? `${p.title} (${p.name})` : p.name,
            avatarMediaId: p.avatarMediaId,
          }))}
        />
        <MyFormEntitySelect
          control={props.control}
          name="presetId"
          label={t("CHAT.OVERRIDES.PRESET")}
          noneLabel={t("CHAT.OVERRIDES.NONE")}
          options={presetsQuery.data}
        />
      </div>

      <MyFormCombobox
        control={props.control}
        name="personaIds"
        label={t("CHAT.OVERRIDES.EXTRA_PERSONAS")}
        searchPlaceholder={t("CHAT.OVERRIDES.SEARCH_PERSONAS")}
        emptyText={t("CHAT.OVERRIDES.NO_PERSONAS")}
        reorderHint={t("CHAT.OVERRIDES.REORDER_HINT")}
        options={personasQuery.data}
      />

      <MyFormCombobox
        control={props.control}
        name="characterIds"
        label={t("CHAT.OVERRIDES.CHARACTERS")}
        searchPlaceholder={t("CHAT.OVERRIDES.SEARCH_CHARACTERS")}
        emptyText={t("CHAT.OVERRIDES.NO_CHARACTERS")}
        reorderHint={t("CHAT.OVERRIDES.REORDER_HINT")}
        options={charactersQuery.data}
      />

      <MyFormCombobox
        control={props.control}
        name="lorebookIds"
        label={t("CHAT.OVERRIDES.LOREBOOKS")}
        searchPlaceholder={t("CHAT.OVERRIDES.SEARCH_LOREBOOKS")}
        emptyText={t("CHAT.OVERRIDES.NO_LOREBOOKS")}
        reorderHint={t("CHAT.OVERRIDES.REORDER_HINT")}
        options={lorebooksQuery.data}
      />
    </>
  );
}

export function OverridesGenerationFields(props: {
  control: Control<ConversationOverridesForm>;
  webSearchEnabled: boolean;
  hasCharacter: boolean;
}) {
  const t = useTranslations();
  const voicePresetsQuery = useVoicePresetsQuery();

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <MyFormKeyedSelect
          control={props.control}
          name="reasoningEffort"
          label={t("CHAT.OVERRIDES.REASONING_EFFORT")}
          fallback={NONE_VALUE}
          optionKeys={REASONING_EFFORT_KEY}
          leadingOptions={REASONING_LEADING_OPTIONS}
        />
        <FormField
          control={props.control}
          name="chatMemory"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <FormLabel>{t("CHAT.OVERRIDES.CHAT_MEMORY")}</FormLabel>
                  <InfoPopover text={t("CHAT.OVERRIDES.CHAT_MEMORY_HINT")} />
                </div>
                <Input
                  type="number"
                  min={1}
                  max={MAX_CHAT_MEMORY}
                  step={1}
                  inputMode="numeric"
                  className="h-7 w-20 text-xs tabular-nums"
                  placeholder={t("CHAT.OVERRIDES.INHERIT")}
                  value={field.value ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "") return field.onChange(null);
                    const n = Math.round(Number(raw));
                    if (!Number.isFinite(n)) return;
                    field.onChange(clamp(n, 1, MAX_CHAT_MEMORY));
                  }}
                />
              </div>
              <FormControl>
                {/* Without step the browser derives one from the range, and at
                    1000 that lands between 8 and 12 where people actually work. */}
                <Slider
                  min={1}
                  max={MAX_CHAT_MEMORY}
                  step={1}
                  value={[field.value ?? DEFAULT_CHAT_MEMORY]}
                  onValueChange={(v) =>
                    field.onChange(Array.isArray(v) ? v[0] : v)
                  }
                />
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={props.control}
          name="contextTokens"
          render={({ field }) => (
            <FormItem className="sm:col-span-2">
              <div className="flex items-center gap-1.5">
                <FormLabel>{t("CHAT.OVERRIDES.CONTEXT_TOKENS")}</FormLabel>
                <InfoPopover text={t("CHAT.OVERRIDES.CONTEXT_TOKENS_HINT")} />
              </div>
              <FormControl>
                <ContextTokensSlider
                  value={field.value ?? null}
                  onChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border p-3">
        <SwitchField
          control={props.control}
          name="streamingEnabled"
          labelKey="CHAT.OVERRIDES.STREAMING_ENABLED"
          fallback
        />
        <SwitchField
          control={props.control}
          name="autoScrollStream"
          labelKey="CHAT.OVERRIDES.AUTO_SCROLL_STREAM"
          fallback
        />
        <SwitchField
          control={props.control}
          name="showReasoning"
          labelKey="CHAT.OVERRIDES.SHOW_REASONING"
          fallback
        />
        {!props.hasCharacter && (
          <SwitchField
            control={props.control}
            name="webSearchEnabled"
            labelKey="CHAT.OVERRIDES.WEB_SEARCH"
          />
        )}
        <SwitchField
          control={props.control}
          name="memoryEnabled"
          labelKey="CHAT.OVERRIDES.MEMORY_ENABLED"
          hintKey="CHAT.OVERRIDES.MEMORY_ENABLED_HINT"
        />
      </div>

      {props.webSearchEnabled && !props.hasCharacter && (
        <div className="grid grid-cols-2 gap-3">
          <MyFormKeyedSelect
            control={props.control}
            name="webSearchEngine"
            label={t("CHAT.OVERRIDES.WEB_SEARCH_ENGINE")}
            fallback="auto"
            optionKeys={WEB_SEARCH_ENGINE_KEY}
            labelClassName="text-muted-foreground text-xs"
          />
          <MyFormKeyedSelect
            control={props.control}
            name="webSearchContextSize"
            label={t("CHAT.OVERRIDES.WEB_SEARCH_CONTEXT_SIZE")}
            fallback="medium"
            optionKeys={WEB_SEARCH_CONTEXT_KEY}
            labelClassName="text-muted-foreground text-xs"
          />
        </div>
      )}

      <span className="text-xs text-muted-foreground">
        {t("CHAT.OVERRIDES.STREAMING_ENABLED_HINT")}
      </span>

      <span className="text-xs text-muted-foreground">
        {t("CHAT.OVERRIDES.AUTO_SCROLL_STREAM_HINT")}
      </span>

      <div className="flex flex-col gap-1 border-t pt-3">
        <SwitchField
          control={props.control}
          name="voiceEnabled"
          labelKey="CHAT.OVERRIDES.VOICE_ENABLED"
        />
        <span className="text-xs text-muted-foreground">
          {t("CHAT.OVERRIDES.VOICE_ENABLED_HINT")}
        </span>
        <MyFormEntitySelect
          control={props.control}
          name="voicePresetId"
          label={t("CHAT.OVERRIDES.VOICE_PRESET")}
          noneLabel={t("CHAT.OVERRIDES.VOICE_PRESET_NONE")}
          options={voicePresetsQuery.data}
        />
      </div>

      <div className="flex flex-col gap-3 border-t pt-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <SwitchField
            control={props.control}
            name="imageEnabled"
            labelKey="CHAT.OVERRIDES.IMAGE_ENABLED"
          />
          <SwitchField
            control={props.control}
            name="imagePreview"
            labelKey="CHAT.OVERRIDES.IMAGE_PREVIEW"
            hintKey="CHAT.OVERRIDES.IMAGE_PREVIEW_HINT"
          />
          <SwitchField
            control={props.control}
            name="useCharAvatarRef"
            labelKey="CHAT.OVERRIDES.USE_CHAR_AVATAR_REF"
            hintKey="CHAT.OVERRIDES.USE_CHAR_AVATAR_REF_HINT"
          />
        </div>
        <ModelField
          control={props.control}
          name="utilityModel"
          labelKey="CHAT.OVERRIDES.UTILITY_MODEL"
        />
        <ModelField
          control={props.control}
          name="titleModel"
          labelKey="CHAT.OVERRIDES.TITLE_MODEL"
          hintKey="CHAT.OVERRIDES.TITLE_MODEL_HINT"
        />
        <MyFormTextarea
          control={props.control}
          name="titlePrompt"
          schema={conversationOverridesFormSchema}
          label={
            <span className="text-xs text-muted-foreground">
              {t("CHAT.OVERRIDES.TITLE_PROMPT")}
            </span>
          }
          className="min-h-16 text-xs"
          placeholder={t("CHAT.OVERRIDES.TITLE_PROMPT_PLACEHOLDER")}
        />
        <ModelField
          image
          control={props.control}
          name="imageModel"
          labelKey="CHAT.OVERRIDES.IMAGE_MODEL"
        />
        <ImagePromptInstructionField control={props.control} />
      </div>
    </>
  );
}

function SwitchField(props: {
  control: Control<ConversationOverridesForm>;
  name:
    | "streamingEnabled"
    | "autoScrollStream"
    | "showReasoning"
    | "webSearchEnabled"
    | "memoryEnabled"
    | "voiceEnabled"
    | "imageEnabled"
    | "imagePreview"
    | "useCharAvatarRef";
  labelKey: TranslationKey;
  hintKey?: TranslationKey;
  fallback?: boolean;
}) {
  const t = useTranslations();
  const label = <FormLabel className="text-xs">{t(props.labelKey)}</FormLabel>;
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(r) => (
        <FormItem className="flex-row items-center gap-2">
          {props.hintKey ? (
            <div className="flex items-center gap-1.5">
              {label}
              <InfoPopover text={t(props.hintKey)} />
            </div>
          ) : (
            label
          )}
          <FormControl>
            <Switch
              size="sm"
              checked={r.field.value ?? props.fallback}
              onCheckedChange={r.field.onChange}
            />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

export function ImageStyleTemplatePicker(props: {
  onPick: (instruction: string) => void;
}) {
  const t = useTranslations();
  return (
    <Select
      value=""
      onValueChange={(id) => {
        const tpl = IMAGE_STYLE_TEMPLATES.find((x) => x.id === id);
        if (tpl) props.onPick(tpl.instruction);
      }}
    >
      <SelectTrigger size="sm" className="h-7 w-36 text-xs">
        <SelectValue placeholder={t("CHAT.OVERRIDES.IMAGE_STYLE_TEMPLATE")} />
      </SelectTrigger>
      <SelectContent>
        {IMAGE_STYLE_TEMPLATES.map((tpl) => (
          <SelectItem key={tpl.id} value={tpl.id}>
            {t(tpl.labelKey)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ImagePromptInstructionField(props: {
  control: Control<ConversationOverridesForm>;
}) {
  const t = useTranslations();
  const form = useFormContext<ConversationOverridesForm>();
  return (
    <FormField
      control={props.control}
      name="promptInstruction"
      render={({ field }) => (
        <FormItem>
          <div className="flex items-center justify-between">
            <FormLabel className="text-xs text-muted-foreground">
              {t("CHAT.OVERRIDES.IMAGE_PROMPT_INSTRUCTION")}
            </FormLabel>
            <ImageStyleTemplatePicker
              onPick={(instruction) =>
                form.setValue("promptInstruction", instruction, {
                  shouldDirty: true,
                })
              }
            />
          </div>
          <FormControl>
            <Textarea
              className="min-h-16 text-xs"
              placeholder={t(
                "CHAT.OVERRIDES.IMAGE_PROMPT_INSTRUCTION_PLACEHOLDER",
              )}
              value={field.value}
              onChange={field.onChange}
            />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

export function OverridesPromptFields(props: {
  control: Control<ConversationOverridesForm>;
}) {
  const t = useTranslations();
  const [focusMemory, setFocusMemory] = useAtom(focusMemoryFieldAtom);

  return (
    <>
      <FormField
        control={props.control}
        name="extraBody"
        render={({ field }) => {
          const invalid = parseExtraBody(field.value).state === "invalid";
          return (
            <FormItem>
              <FormLabel>{t("CHAT.OVERRIDES.EXTRA_BODY")}</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  placeholder={t("CHAT.OVERRIDES.EXTRA_BODY_PLACEHOLDER")}
                  rows={4}
                  className={
                    invalid
                      ? "border-destructive font-mono text-xs focus-visible:ring-destructive"
                      : "font-mono text-xs"
                  }
                />
              </FormControl>
              <p className="text-xs text-muted-foreground">
                {invalid
                  ? t("CHAT.OVERRIDES.EXTRA_BODY_INVALID")
                  : t("CHAT.OVERRIDES.EXTRA_BODY_HINT")}
              </p>
            </FormItem>
          );
        }}
      />

      <MyFormTextarea
        control={props.control}
        name="systemPromptOverride"
        schema={conversationOverridesFormSchema}
        label={t("CHAT.OVERRIDES.SYSTEM_PROMPT")}
        placeholder={t("CHAT.OVERRIDES.SYSTEM_PROMPT_PLACEHOLDER")}
        rows={4}
      />

      <div className="flex flex-col gap-2">
        <FormField
          control={props.control}
          name="authorNote"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center gap-1.5">
                <FormLabel>{t("CHAT.OVERRIDES.AUTHOR_NOTE")}</FormLabel>
                <InfoPopover text={t("CHAT.OVERRIDES.AUTHOR_NOTE_HINT")} />
              </div>
              <FormControl>
                <Textarea
                  {...field}
                  ref={(el) => {
                    field.ref(el);
                    if (!el || !focusMemory) return;
                    setFocusMemory(false);
                    el.scrollIntoView({ block: "center" });
                    el.focus({ preventScroll: true });
                  }}
                  placeholder={t("CHAT.OVERRIDES.AUTHOR_NOTE_PLACEHOLDER")}
                  rows={3}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={props.control}
          name="authorNoteDepth"
          render={({ field }) => (
            <FormItem className="flex-row items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                {t("CHAT.OVERRIDES.AUTHOR_NOTE_DEPTH")}
              </Label>
              <FormControl>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={field.value}
                  onChange={(e) => field.onChange(Number(e.target.value) || 0)}
                  className="w-20"
                />
              </FormControl>
            </FormItem>
          )}
        />
      </div>
    </>
  );
}
