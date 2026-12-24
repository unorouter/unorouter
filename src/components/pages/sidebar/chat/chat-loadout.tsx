"use client";

import { EntitySelect } from "@/components/elements/form/my-form-entity-select";
import { EntityMultiSelect } from "@/components/elements/form/my-form-combobox";
import { useCardsQuery } from "@/hooks/ai/rp/cards";
import { useCharactersQuery } from "@/hooks/ai/rp/characters";
import { useLorebooksQuery } from "@/hooks/ai/rp/lorebooks";
import { usePersonasQuery } from "@/hooks/ai/rp/personas";
import { usePresetsQuery } from "@/hooks/ai/rp/presets";
import { useVoicePresetsQuery } from "@/hooks/ai/voice-hook";
import { useMediaFocal, useMediaSrc } from "@/hooks/ai/use-media-src";
import { loadoutId } from "@/lib/ai/rp/default-entity";
import { NONE_VALUE } from "@/lib/config/constants";
import { readLocalCard } from "@/lib/db/client/data/rp/rp";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import type { NamedEntity } from "@/lib/types";
import { chatLoadoutAtom, type ChatLoadout } from "@/store/chat-store";
import { useAtom } from "jotai";
import { handleError } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

function EntityPicker(props: {
  label: string;
  noneLabel: string;
  value: string | null;
  options: NamedEntity[] | undefined;
  onChange: (id: string | null) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs text-muted-foreground">{props.label}</span>
      <EntitySelect
        className="h-8"
        value={props.value}
        onChange={props.onChange}
        noneLabel={props.noneLabel}
        options={props.options}
      />
    </div>
  );
}

function MultiPicker(props: {
  label: string;
  searchPlaceholder: string;
  emptyText: string;
  value: string[];
  options: NamedEntity[] | undefined;
  onChange: (ids: string[]) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{props.label}</span>
      <EntityMultiSelect
        value={props.value}
        onChange={props.onChange}
        options={props.options}
        searchPlaceholder={props.searchPlaceholder}
        emptyText={props.emptyText}
      />
    </div>
  );
}

type GalleryCharacter = NonNullable<
  ReturnType<typeof useCharactersQuery>["data"]
>[number];

function GalleryTile(props: {
  character: GalleryCharacter;
  selected: boolean;
  onToggle: () => void;
}) {
  const src = useMediaSrc(props.character.avatarMediaId);
  const objectPosition = useMediaFocal(props.character.avatarMediaId);
  return (
    <button
      type="button"
      onClick={props.onToggle}
      aria-pressed={props.selected}
      className={cn(
        "bg-muted/40 hover:bg-muted relative flex w-28 shrink-0 snap-start flex-col overflow-hidden rounded-md border text-left transition-colors",
        props.selected && "border-primary ring-primary ring-2",
      )}
    >
      <div className="relative aspect-[3/4] w-full bg-muted">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob URL, next/image cannot optimize it
          <img
            src={src}
            alt={props.character.name}
            className="absolute inset-0 size-full object-cover"
            style={{ objectPosition }}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-3xl font-medium text-muted-foreground">
            {props.character.name[0]?.toUpperCase() ?? "?"}
          </span>
        )}
        {props.selected && (
          <span className="absolute top-1 right-1 rounded-full bg-primary p-0.5 text-primary-foreground">
            <Icon name="check" className="size-3" />
          </span>
        )}
      </div>
      <div className="flex flex-col gap-0.5 p-1.5">
        <span className="truncate text-xs font-medium">
          {props.character.name}
        </span>
        {props.character.description && (
          <span className="line-clamp-2 text-[10px] leading-tight text-muted-foreground">
            {props.character.description}
          </span>
        )}
      </div>
    </button>
  );
}

function CharacterGallery(props: {
  characters: GalleryCharacter[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const sorted = [...props.characters].sort(
    (a, b) =>
      Number(b.isFavorite) - Number(a.isFavorite) ||
      b.updatedAt.getTime() - a.updatedAt.getTime(),
  );
  return (
    // inline-size containment keeps the tiles from widening the whole thread.
    <div className="-mx-3 flex snap-x gap-2 overflow-x-auto px-3 pb-1 [contain:inline-size]">
      {sorted.map((c) => {
        const selected = props.value.includes(c.id);
        return (
          <GalleryTile
            key={c.id}
            character={c}
            selected={selected}
            onToggle={() =>
              props.onChange(
                selected
                  ? props.value.filter((id) => id !== c.id)
                  : [...props.value, c.id],
              )
            }
          />
        );
      })}
    </div>
  );
}

export function ChatLoadout() {
  const t = useTranslations();
  const [loadout, setLoadout] = useAtom(chatLoadoutAtom);
  const presets = usePresetsQuery().data;
  const personas = usePersonasQuery().data;
  const characters = useCharactersQuery().data;
  const lorebooks = useLorebooksQuery().data;
  const cards = useCardsQuery().data;
  const voicePresets = useVoicePresetsQuery().data;

  const patch = (next: Partial<ChatLoadout>) =>
    setLoadout({ ...loadout, ...next });

  // Patches the LOADOUT, never the apply mutation: no conversation exists yet.
  const applyCard = async (cardId: string | null) => {
    if (!cardId) {
      patch({ personaId: null, characterIds: [], lorebookIds: [] });
      return;
    }
    const card = await readLocalCard(cardId);
    if (!card) return;
    patch({
      personaId: card.personaId ?? null,
      characterIds: card.cardCharacters.map((c) => c.characterId),
      lorebookIds: card.cardLorebooks.map((l) => l.lorebookId),
    });
    toast.success(t("RP.CARDS_APPLIED"));
  };

  const hasNothing =
    (presets?.length ?? 0) === 0 &&
    (personas?.length ?? 0) === 0 &&
    (characters?.length ?? 0) === 0 &&
    (lorebooks?.length ?? 0) === 0;
  if (hasNothing) return null;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
      <span className="text-xs font-medium tracking-wide text-foreground uppercase">
        {t("CHAT.LOADOUT.TITLE")}
      </span>
      <div className="grid grid-cols-2 gap-3">
        <EntityPicker
          label={t("CHAT.OVERRIDES.PRESET")}
          noneLabel={t("CHAT.OVERRIDES.NONE")}
          value={loadoutId(loadout.presetId, presets)}
          options={presets}
          onChange={(id) => patch({ presetId: id ?? NONE_VALUE })}
        />
        <EntityPicker
          label={t("CHAT.OVERRIDES.PERSONA")}
          noneLabel={t("CHAT.OVERRIDES.NONE")}
          value={loadoutId(loadout.personaId, personas)}
          options={personas}
          onChange={(id) => patch({ personaId: id ?? NONE_VALUE })}
        />
        {(voicePresets?.length ?? 0) > 0 && (
          <EntityPicker
            label={t("CHAT.OVERRIDES.VOICE_PRESET")}
            noneLabel={t("CHAT.OVERRIDES.VOICE_PRESET_NONE")}
            value={loadout.voicePresetId ?? null}
            options={voicePresets}
            onChange={(id) => patch({ voicePresetId: id })}
          />
        )}
      </div>
      {(characters?.length ?? 0) > 0 && (
        <CharacterGallery
          characters={characters ?? []}
          value={loadout.characterIds}
          onChange={(ids) => patch({ characterIds: ids })}
        />
      )}
      <MultiPicker
        label={t("CHAT.OVERRIDES.CHARACTERS")}
        searchPlaceholder={t("CHAT.OVERRIDES.SEARCH_CHARACTERS")}
        emptyText={t("CHAT.OVERRIDES.NO_CHARACTERS")}
        value={loadout.characterIds}
        options={characters}
        onChange={(ids) => patch({ characterIds: ids })}
      />
      <MultiPicker
        label={t("CHAT.OVERRIDES.LOREBOOKS")}
        searchPlaceholder={t("CHAT.OVERRIDES.SEARCH_LOREBOOKS")}
        emptyText={t("CHAT.OVERRIDES.NO_LOREBOOKS")}
        value={loadout.lorebookIds}
        options={lorebooks}
        onChange={(ids) => patch({ lorebookIds: ids })}
      />
      {(cards?.length ?? 0) > 0 && (
        <EntityPicker
          label={t("RP.CARDS_TITLE")}
          noneLabel={t("CHAT.OVERRIDES.NONE")}
          value={null}
          options={cards}
          onChange={(id) => applyCard(id).catch((e) => handleError(e, t))}
        />
      )}
      <p className="text-xs text-muted-foreground">{t("CHAT.LOADOUT.HINT")}</p>
    </div>
  );
}
