"use client";

import { useMarkDirtyForm } from "@/hooks/ui/use-rp-form";

import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  useChatBindingsQuery,
  useChatSettingsQuery,
  useUpdateChatBindingsMutation,
  useUpdateChatSettingsMutation,
} from "@/hooks/ai/rp/conversations";
import { usePersonasQuery } from "@/hooks/ai/rp/personas";
import { usePresetsQuery } from "@/hooks/ai/rp/presets";
import { useModelDetailQuery } from "@/hooks/models/pricing-hook";
import { useIsMobile } from "@/hooks/ui/use-mobile";
import { isCustomModelId } from "@/lib/ai/chat/custom-provider-id";
import { loadoutId } from "@/lib/ai/rp/default-entity";
import { NONE_VALUE } from "@/lib/config/constants";
import {
  conversationOverridesFormSchema,
  type ConversationOverridesForm,
} from "@/lib/validation/rp-forms";
import {
  chatDefaultsAtom,
  chatLoadoutAtom,
  chatModelAtom,
  chatWebSearchAtom,
  samplerMemoryByModelAtom,
} from "@/store/chat-store";
import { typeboxResolver } from "@hookform/resolvers/typebox";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { SamplingFields } from "../rp/sampling-fields";
import {
  buildBindingsBody,
  buildDefaultsOverrides,
  buildSettingsBody,
  computeFormValues,
  writeSamplerMemory,
} from "./form-handler";
import { ImageRefsField } from "./image-refs-field";
import {
  OverridesBindingFields,
  OverridesGenerationFields,
  OverridesPromptFields,
} from "./override-fields";
import { formDefaults } from "@/lib/validation/helpers";

type DrawerProps = {
  convId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ConversationOverridesDrawer(props: DrawerProps) {
  const t = useTranslations();
  const isMobile = useIsMobile();
  const isDefaultsMode = !props.convId;
  const [chatDefaults, setChatDefaults] = useAtom(chatDefaultsAtom);
  const setLoadout = useSetAtom(chatLoadoutAtom);
  const [samplerMemoryByModel, setSamplerMemoryByModel] = useAtom(
    samplerMemoryByModelAtom,
  );
  const activeModelName = useAtomValue(chatModelAtom);
  const [webSearch, setWebSearch] = useAtom(chatWebSearchAtom);
  const activeModel = useModelDetailQuery(activeModelName ?? null).data;
  const activeModelMetadata = activeModel?.metadata;
  const settingsQuery = useChatSettingsQuery(props.convId ?? undefined);
  const bindingsQuery = useChatBindingsQuery(props.convId ?? undefined);

  const updateSettings = useUpdateChatSettingsMutation();
  const updateBindings = useUpdateChatBindingsMutation();

  const settings = settingsQuery.data;
  const bindings = bindingsQuery.data;

  const presetsQuery = usePresetsQuery();
  const personasQuery = usePersonasQuery();
  const loadout = useAtomValue(chatLoadoutAtom);
  // Before the first send there is no settings row; the loadout is the only record.
  const effectivePresetId = settings
    ? settings.presetId
    : loadoutId(loadout.presetId, presetsQuery.data);
  const boundPreset =
    (effectivePresetId
      ? presetsQuery.data?.find((p) => p.id === effectivePresetId)
      : null) ?? null;

  const formValues = computeFormValues({
    isDefaultsMode,
    // A new chat starts with the globe's state, so the switch shows that one.
    chatDefaults: { ...chatDefaults, webSearchEnabled: webSearch },
    activeModelName,
    samplerMemoryByModel,
    settings,
    bindings,
    preset: boundPreset,
  });

  const form = useForm({
    resolver: typeboxResolver(conversationOverridesFormSchema),
    defaultValues: formDefaults(conversationOverridesFormSchema),
    values: formValues,
    resetOptions: { keepDirtyValues: true },
  });
  useMarkDirtyForm(form.formState.isDirty);

  const webSearchEnabled = useWatch({
    control: form.control,
    name: "webSearchEnabled",
  });
  const characterIds = useWatch({
    control: form.control,
    name: "characterIds",
  });

  const onSubmit = async (data: ConversationOverridesForm) => {
    writeSamplerMemory(
      data,
      activeModelName,
      samplerMemoryByModel,
      setSamplerMemoryByModel,
    );

    if (isDefaultsMode) {
      setChatDefaults(buildDefaultsOverrides(data));
      setWebSearch(data.webSearchEnabled);
      toast.success(t("COMMON.SAVED"));
      return;
    }
    try {
      await updateSettings.mutateAsync({
        convId: props.convId!,
        body: buildSettingsBody(data, boundPreset),
      });
      setWebSearch(data.webSearchEnabled);
      await updateBindings.mutateAsync({
        convId: props.convId!,
        body: buildBindingsBody(data, bindings),
      });
      // With a default set, new chats keep starting from it.
      setLoadout({
        presetId: presetsQuery.data?.some((p) => p.isDefault)
          ? loadout.presetId
          : data.presetId === NONE_VALUE
            ? null
            : data.presetId,
        personaId: personasQuery.data?.some((p) => p.isDefault)
          ? loadout.personaId
          : data.personaId === NONE_VALUE
            ? null
            : data.personaId,
        characterIds: data.characterIds,
        lorebookIds: data.lorebookIds,
      });
      toast.success(t("COMMON.SAVED"));
    } catch {
      // useApiMutation already reported it; the catch stops the form rethrowing.
    }
  };

  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className="max-h-[90dvh] overflow-hidden sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>{t("CHAT.OVERRIDES.TITLE")}</SheetTitle>
          <SheetDescription>{t("CHAT.OVERRIDES.DESCRIPTION")}</SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto px-4 pb-1">
              {!isDefaultsMode && (
                <OverridesBindingFields control={form.control} />
              )}

              <OverridesGenerationFields
                control={form.control}
                webSearchEnabled={webSearchEnabled}
                canWebSearch={
                  characterIds.length === 0 &&
                  !isCustomModelId(activeModelName ?? "")
                }
              />

              {!isDefaultsMode && <ImageRefsField convId={props.convId!} />}

              <SamplingFields metadata={activeModelMetadata} />

              <OverridesPromptFields control={form.control} />
            </div>

            <SheetFooter>
              <Button
                type="submit"
                disabled={updateSettings.isPending || updateBindings.isPending}
              >
                {t("COMMON.SAVE")}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
