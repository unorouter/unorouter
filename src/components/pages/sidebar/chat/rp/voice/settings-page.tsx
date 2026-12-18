"use client";

import { MyFormInput } from "@/components/elements/form/my-form-input";
import { MyFormKeyedSelect } from "@/components/elements/form/my-form-keyed-select";
import { MyFormSwitch } from "@/components/elements/form/my-form-switch";
import { MyFormTextarea } from "@/components/elements/form/my-form-textarea";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  useDeleteVoicePresetMutation,
  useFishVoicesQuery,
  useSaveVoicePresetMutation,
  useSaveVoiceSettingsMutation,
  useVoicePresetsQuery,
  useVoiceSettingsQuery,
} from "@/hooks/ai/voice-hook";
import type { UseFormReturn } from "react-hook-form";
import { useRpForm } from "@/hooks/ui/use-rp-form";
import {
  speak,
  voicePlaybackAtom,
  unlockVoice,
} from "@/components/pages/sidebar/chat/rp/voice/speak";
import { cn } from "@/lib/utils";
import { isOneOf } from "@/lib/utils/base";
import { handleError } from "@/lib/utils/client";
import { dayjs } from "@/lib/utils/format/date";
import { formDefaults } from "@/lib/validation/helpers";
import {
  FISH_VOICE_LANGUAGES,
  MAX_VOICE_SPEAKERS,
  type FishVoiceLanguage,
  voiceSettingsForm,
  type VoiceSettingsForm,
} from "@/lib/validation/voice";
import { chatStore, convIdAtom } from "@/store/chat-store";
import { Link } from "@/i18n/navigation";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { ModelField } from "@/components/pages/sidebar/chat/overrides/model-fields";
import { AUTO_GROUP } from "@/lib/config/constants";
import { useAtomValue } from "jotai";
import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue, useState } from "react";
import {
  type Control,
  type FieldPathByValue,
  useFieldArray,
} from "react-hook-form";

const MODEL_KEYS = {
  "s3-pro-free": "CHAT.VOICE.MODEL_S3_FREE",
  "s3-pro": "CHAT.VOICE.MODEL_S3",
  "drama-3": "CHAT.VOICE.MODEL_DRAMA",
  "s2.1-pro": "CHAT.VOICE.MODEL_PRO",
  s1: "CHAT.VOICE.MODEL_S1",
} as const;

const READ_MODE_KEYS = {
  all: "CHAT.VOICE.READ_ALL",
  dialogue: "CHAT.VOICE.READ_DIALOGUE",
  split: "CHAT.VOICE.READ_SPLIT",
} as const;

const TEST_KEY = "voice-settings-test";

// Loads a preset into the form below; saving the form makes it the default.
// Chats pick a preset in their own settings.
function VoicePresetBar(props: { form: UseFormReturn<VoiceSettingsForm> }) {
  const t = useTranslations();
  const presetsQuery = useVoicePresetsQuery();
  const saveMut = useSaveVoicePresetMutation();
  const deleteMut = useDeleteVoicePresetMutation();
  const [selected, setSelected] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const presets = presetsQuery.data ?? [];
  const current = presets.find((p) => p.id === selected) ?? null;

  const load = (id: string) => {
    const preset = presets.find((p) => p.id === id);
    if (!preset) return;
    setSelected(id);
    const values = props.form.getValues();
    props.form.reset(
      formDefaults(voiceSettingsForm, {
        ...values,
        ...preset.settings,
        apiKey: values.apiKey,
      }),
      // The form keeps dirty fields across resets by default; a loaded preset
      // has to replace them.
      { keepDefaultValues: true, keepDirtyValues: false },
    );
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <span className="text-sm font-medium">{t("CHAT.VOICE.PRESETS")}</span>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={selected ?? ""} onValueChange={(v) => v && load(v)}>
          <SelectTrigger className="min-w-48 flex-1">
            <SelectValue placeholder={t("CHAT.VOICE.PRESET_PICK")}>
              {current?.name}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {presets.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {current && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saveMut.isPending}
              onClick={() =>
                saveMut.mutate({
                  id: current.id,
                  name: current.name,
                  form: props.form.getValues(),
                })
              }
            >
              {t("CHAT.VOICE.PRESET_UPDATE")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                deleteMut.mutate(current.id, {
                  onSuccess: () => setSelected(null),
                })
              }
            >
              <Icon name="trash-2" className="size-4" />
            </Button>
          </>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t("CHAT.VOICE.PRESET_NAME")}
          maxLength={100}
          className="flex-1"
        />
        <Button
          type="button"
          size="sm"
          disabled={!newName.trim() || saveMut.isPending}
          onClick={() =>
            saveMut.mutate(
              { id: null, name: newName, form: props.form.getValues() },
              {
                onSuccess: (res) => {
                  setSelected(res.id);
                  setNewName("");
                },
              },
            )
          }
        >
          {t("CHAT.VOICE.PRESET_SAVE_NEW")}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {t("CHAT.VOICE.PRESETS_HINT")}
      </p>
    </div>
  );
}

export function VoiceSettingsPage() {
  const t = useTranslations();
  const convId = useAtomValue(convIdAtom);
  const settingsQuery = useVoiceSettingsQuery();
  const saveMut = useSaveVoiceSettingsMutation();
  const playing = useAtomValue(voicePlaybackAtom, { store: chatStore })?.key;
  const row = settingsQuery.data;
  const form = useRpForm(
    voiceSettingsForm,
    row
      ? formDefaults(voiceSettingsForm, {
          ...row,
          voiceId: row.voiceId ?? "",
          narratorVoiceId: row.narratorVoiceId ?? "",
          voiceName: row.voiceName ?? "",
          speakerModel: row.speakerModel ?? "",
          speakerPrompt: row.speakerPrompt ?? "",
          speakerGroup: row.speakerGroup ?? AUTO_GROUP,
        })
      : undefined,
  );
  const apiKey = form.watch("apiKey");

  const test = (values: VoiceSettingsForm) => {
    const now = dayjs().toDate();
    speak(
      TEST_KEY,
      {
        ...values,
        id: "test",
        voiceId: values.voiceId || null,
        narratorVoiceId: values.narratorVoiceId || null,
        createdAt: now,
        updatedAt: now,
      },
      t("CHAT.VOICE.TEST_TEXT"),
      null,
    ).catch((e) => handleError(e, t));
  };

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          className="-ml-2 self-start text-muted-foreground"
          render={
            <Link
              href={
                convId
                  ? { pathname: "/chat/[convId]", params: { convId } }
                  : "/chat"
              }
            />
          }
        >
          <Icon name="arrow-left" className="mr-2 size-4" />
          {t("RP.BACK_TO_CHAT")}
        </Button>
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            {t("CHAT.VOICE.TITLE")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("CHAT.VOICE.INTRO")}
          </p>
        </div>
        <VoicePresetBar form={form} />
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((v) => saveMut.mutate(v))}
            className="flex flex-col gap-4"
          >
            <MyFormInput
              control={form.control}
              name="apiKey"
              schema={voiceSettingsForm}
              type="password"
              autoComplete="off"
              label={t("CHAT.VOICE.API_KEY")}
            />
            <p className="-mt-2 text-[11px] text-muted-foreground">
              {t("CHAT.VOICE.API_KEY_HINT")}
            </p>
            <MyFormKeyedSelect
              control={form.control}
              name="model"
              label={t("CHAT.VOICE.MODEL")}
              fallback="s3-pro-free"
              optionKeys={MODEL_KEYS}
            />
            <VoiceField
              control={form.control}
              name="voiceId"
              apiKey={apiKey}
              label={t("CHAT.VOICE.VOICE")}
              hint={t("CHAT.VOICE.VOICE_HINT")}
            />
            {form.watch("readMode") !== "all" && (
              <MyFormInput
                control={form.control}
                name="voiceName"
                schema={voiceSettingsForm}
                label={t("CHAT.VOICE.VOICE_NAME")}
                placeholder={t("CHAT.VOICE.SPEAKER_NAME_PLACEHOLDER")}
                description={t("CHAT.VOICE.VOICE_NAME_HINT")}
              />
            )}
            <SliderField
              control={form.control}
              name="speed"
              label={t("CHAT.VOICE.SPEED")}
              min={0.5}
              max={2}
              step={0.05}
              format={(v) => `${v.toFixed(2)}x`}
            />
            <SliderField
              control={form.control}
              name="volume"
              label={t("CHAT.VOICE.VOLUME")}
              min={-20}
              max={20}
              step={0.5}
              format={(v) => `${v > 0 ? "+" : ""}${v} dB`}
            />
            <MyFormKeyedSelect
              control={form.control}
              name="readMode"
              label={t("CHAT.VOICE.READ_MODE")}
              fallback="all"
              optionKeys={READ_MODE_KEYS}
            />
            <MyFormSwitch
              control={form.control}
              name="asteriskAsDialogue"
              label={t("CHAT.VOICE.ASTERISK_DIALOGUE")}
              description={t("CHAT.VOICE.ASTERISK_DIALOGUE_HINT")}
            />
            {form.watch("readMode") === "split" && (
              <div className="flex flex-col gap-4 rounded-md border border-border/40 p-3">
                <VoiceField
                  control={form.control}
                  name="narratorVoiceId"
                  apiKey={apiKey}
                  label={t("CHAT.VOICE.NARRATOR")}
                  hint={t("CHAT.VOICE.NARRATOR_HINT")}
                />
                <SliderField
                  control={form.control}
                  name="narratorSpeed"
                  label={t("CHAT.VOICE.NARRATOR_SPEED")}
                  min={0.5}
                  max={2}
                  step={0.05}
                  format={(v) => `${v.toFixed(2)}x`}
                />
                <SliderField
                  control={form.control}
                  name="narratorVolume"
                  label={t("CHAT.VOICE.NARRATOR_VOLUME")}
                  min={-20}
                  max={20}
                  step={0.5}
                  format={(v) => `${v > 0 ? "+" : ""}${v} dB`}
                />
              </div>
            )}
            {form.watch("readMode") !== "all" && (
              <SpeakersField control={form.control} apiKey={apiKey} />
            )}
            <MyFormSwitch
              control={form.control}
              name="autoplay"
              label={t("CHAT.VOICE.AUTOPLAY")}
              description={t("CHAT.VOICE.AUTOPLAY_HINT")}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!apiKey.trim()}
                onClick={(e) => {
                  void unlockVoice().catch(() => {});
                  void form.handleSubmit(test)(e);
                }}
              >
                <Icon
                  name={playing === TEST_KEY ? "loader" : "volume-2"}
                  className={cn(
                    "mr-1.5 size-4",
                    playing === TEST_KEY && "animate-spin",
                  )}
                />
                {t("CHAT.VOICE.TEST")}
              </Button>
              <Button type="submit" disabled={saveMut.isPending}>
                {t("COMMON.SAVE")}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}

function SpeakersField(props: {
  control: Control<VoiceSettingsForm>;
  apiKey: string;
}) {
  const t = useTranslations();
  const speakers = useFieldArray({
    control: props.control,
    name: "speakers",
  });
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium">{t("CHAT.VOICE.SPEAKERS")}</p>
        <p className="text-[11px] text-muted-foreground">
          {t("CHAT.VOICE.SPEAKERS_HINT")}
        </p>
      </div>
      {speakers.fields.map((field, i) => (
        <div
          key={field.id}
          className="flex flex-col gap-4 rounded-md border border-border/40 p-3"
        >
          <div className="flex items-end gap-2">
            <MyFormInput
              control={props.control}
              name={`speakers.${i}.name`}
              schema={voiceSettingsForm}
              label={t("CHAT.VOICE.SPEAKER_NAME")}
              placeholder={t("CHAT.VOICE.SPEAKER_NAME_PLACEHOLDER")}
              className="flex-1"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("CHAT.VOICE.REMOVE_SPEAKER")}
              onClick={() => {
                logChatDebug("voice.speaker.remove", {
                  index: i,
                  before: speakers.fields.length,
                });
                speakers.remove(i);
              }}
            >
              <Icon name="trash-2" className="size-4" />
            </Button>
          </div>
          <VoiceField
            control={props.control}
            name={`speakers.${i}.voiceId`}
            apiKey={props.apiKey}
            label={t("CHAT.VOICE.VOICE")}
            hint={t("CHAT.VOICE.SPEAKER_VOICE_HINT")}
          />
          <SliderField
            control={props.control}
            name={`speakers.${i}.speed`}
            label={t("CHAT.VOICE.SPEED")}
            min={0.5}
            max={2}
            step={0.05}
            format={(v) => `${v.toFixed(2)}x`}
          />
          <SliderField
            control={props.control}
            name={`speakers.${i}.volume`}
            label={t("CHAT.VOICE.VOLUME")}
            min={-20}
            max={20}
            step={0.5}
            format={(v) => `${v > 0 ? "+" : ""}${v} dB`}
          />
        </div>
      ))}
      {speakers.fields.length > 0 && (
        <ModelField
          control={props.control}
          name="speakerModel"
          groupName="speakerGroup"
          labelKey="CHAT.VOICE.SPEAKER_MODEL"
          hintKey="CHAT.VOICE.SPEAKER_MODEL_HINT"
        />
      )}
      {speakers.fields.length > 0 && (
        <MyFormTextarea
          control={props.control}
          name="speakerPrompt"
          schema={voiceSettingsForm}
          label={t("CHAT.VOICE.SPEAKER_PROMPT")}
          description={t("CHAT.VOICE.SPEAKER_PROMPT_HINT")}
        />
      )}
      {speakers.fields.length < MAX_VOICE_SPEAKERS && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() =>
            speakers.append({ name: "", voiceId: "", speed: 1, volume: 0 })
          }
        >
          <Icon name="plus" className="mr-1.5 size-4" />
          {t("CHAT.VOICE.ADD_SPEAKER")}
        </Button>
      )}
    </div>
  );
}

function SliderField(props: {
  control: Control<VoiceSettingsForm>;
  name: FieldPathByValue<VoiceSettingsForm, number>;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(r) => (
        <FormItem>
          <div className="flex items-center justify-between">
            <FormLabel>{props.label}</FormLabel>
            <span className="text-xs text-muted-foreground tabular-nums">
              {props.format(r.field.value)}
            </span>
          </div>
          <FormControl>
            <Slider
              min={props.min}
              max={props.max}
              step={props.step}
              value={[r.field.value]}
              onValueChange={(v) => {
                const n = Array.isArray(v) ? v[0] : v;
                if (typeof n === "number") r.field.onChange(n);
              }}
            />
          </FormControl>
        </FormItem>
      )}
    />
  );
}

function VoiceField(props: {
  control: Control<VoiceSettingsForm>;
  name: FieldPathByValue<VoiceSettingsForm, string>;
  apiKey: string;
  label: string;
  hint: string;
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(r) => (
        <FormItem>
          <FormLabel>{props.label}</FormLabel>
          <p className="text-[11px] text-muted-foreground">{props.hint}</p>
          <VoicePicker
            value={r.field.value}
            onChange={r.field.onChange}
            apiKey={props.apiKey}
          />
        </FormItem>
      )}
    />
  );
}

const isFishLanguage = isOneOf(FISH_VOICE_LANGUAGES);

export function VoicePicker(props: {
  value: string;
  onChange: (id: string) => void;
  apiKey: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const [lang, setLang] = useState<FishVoiceLanguage | "">("");
  const query = useDeferredValue(search);
  const voicesQuery = useFishVoicesQuery(query, lang, props.apiKey);
  const voices = voicesQuery.data ?? [];
  const languageName = new Intl.DisplayNames([locale], { type: "language" });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("CHAT.VOICE.SEARCH_PLACEHOLDER")}
          disabled={!props.apiKey.trim()}
          className="min-w-0 flex-1"
        />
        <Select
          value={lang || "all"}
          onValueChange={(v) => setLang(isFishLanguage(v) ? v : "")}
          disabled={!props.apiKey.trim()}
        >
          <SelectTrigger className="w-36 shrink-0">
            <SelectValue>
              {lang ? languageName.of(lang) : t("CHAT.VOICE.ALL_LANGUAGES")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("CHAT.VOICE.ALL_LANGUAGES")}</SelectItem>
            {FISH_VOICE_LANGUAGES.map((l) => (
              <SelectItem key={l} value={l}>
                {languageName.of(l)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {props.apiKey.trim() && (
        <div className="flex max-h-40 flex-col overflow-y-auto rounded-md border border-border/40">
          {voices.length === 0 && !voicesQuery.isFetching && (
            <div className="p-2 text-xs text-muted-foreground">
              {t("CHAT.VOICE.NO_VOICES")}
            </div>
          )}
          {voices.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => props.onChange(v.id === props.value ? "" : v.id)}
              className={cn(
                "hover:bg-accent flex flex-col items-start gap-0.5 px-2 py-1.5 text-left",
                v.id === props.value && "bg-accent",
              )}
            >
              <span className="text-sm">{v.title}</span>
              <span className="line-clamp-1 text-[11px] text-muted-foreground">
                {[...v.languages, ...v.tags.slice(0, 4)].join(", ")}
              </span>
            </button>
          ))}
        </div>
      )}
      <Input
        value={props.value}
        onChange={(e) => props.onChange(e.target.value.trim())}
        placeholder={t("CHAT.VOICE.VOICE_ID_PLACEHOLDER")}
        className="font-mono text-xs"
      />
    </div>
  );
}
