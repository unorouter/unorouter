"use client";

import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import {
  useCharactersQuery,
  useDeleteCharacterMutation,
  useDeleteCharactersMutation,
  useDeleteCharactersWithRelatedMutation,
  useDuplicateCharacterMutation,
  useImportCharacterCardMutation,
  useImportCharacterFromUrlMutation,
} from "@/hooks/ai/rp/characters";
import type { EditorState, TranslationKey } from "@/lib/types";
import { confirmChoice } from "@/components/ui/confirm";
import type { CharacterExportFormat } from "@/lib/validation/rp";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRpExportMutation } from "@/hooks/ai/rp/use-export-mutation";
import {
  RpAvatar,
  RpEntityRow,
  rpFilter,
  RpExportMenu,
  RP_ACTION_BUTTON,
  RpImportControl,
  RpListDialog,
  toggleRpSelected,
} from "../shared/rp-list-parts";
import { useToggleFavoriteMutation } from "@/hooks/ai/rp/favorites";
import { CharacterEditor } from "./editor";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CharacterList(props: Props) {
  const t = useTranslations();
  const charsQuery = useCharactersQuery();
  const [rpQuery, setRpQuery] = useState("");
  const deleteManyMut = useDeleteCharactersMutation();
  const [selectedIds, setSelectedIds] = useState<Set<string> | null>(null);
  const deleteMut = useDeleteCharacterMutation();
  const deleteRelatedMut = useDeleteCharactersWithRelatedMutation();
  const duplicateMut = useDuplicateCharacterMutation();
  const importMut = useImportCharacterCardMutation();
  const importUrlMut = useImportCharacterFromUrlMutation();
  const exportMut = useRpExportMutation();
  const favoriteMut = useToggleFavoriteMutation("character");

  const [view, setView] = useState<EditorState>({ mode: "list" });

  const visible = rpFilter(charsQuery.data, rpQuery, (c) => [
    c.name,
    c.description,
  ]);

  const confirmDelete = (titleKey: TranslationKey, descKey: TranslationKey) =>
    confirmChoice({
      title: t(titleKey),
      description: t(descKey),
      confirmLabel: t("COMMON.DELETE"),
      cancelLabel: t("COMMON.CANCEL"),
      destructive: true,
      altLabel: t("RP.DELETE_WITH_RELATED"),
      altDestructive: true,
    });

  const handleDeleteSelected = async (ids: string[]) => {
    const choice = await confirmDelete(
      "COMMON.CONFIRM.DELETE_CHARACTERS_TITLE",
      "COMMON.CONFIRM.DELETE_CHARACTERS_DESC",
    );
    if (!choice) return;
    const done = { onSuccess: () => setSelectedIds(null) };
    if (choice === "alt") deleteRelatedMut.mutate(ids, done);
    else deleteManyMut.mutate(ids, done);
  };

  const handleExport = (id: string, format: CharacterExportFormat) =>
    exportMut.mutate({ kind: "characters", id, format });

  return (
    <RpListDialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      className="sm:max-w-2xl"
      titleKey="RP.CHARACTERS_TITLE"
      title={
        view.mode === "edit"
          ? t(view.id ? "COMMON.EDIT" : "RP.CHARACTERS_NEW")
          : undefined
      }
      onBack={
        view.mode === "edit" ? () => setView({ mode: "list" }) : undefined
      }
      emptyKey="RP.CHARACTERS_EMPTY"
      isEmpty={charsQuery.data?.length === 0}
      editingId={view.mode === "edit" ? (view.id ?? "new") : null}
      query={rpQuery}
      setQuery={setRpQuery}
      selection={{
        ids: selectedIds,
        visibleIds: visible.map((row) => row.id),
        onChange: setSelectedIds,
        onDelete: handleDeleteSelected,
        isPending: deleteManyMut.isPending,
      }}
      actions={
        <>
          <RpImportControl
            accept="image/png,image/webp,application/json,.charx,application/zip"
            labelKey="RP.CHARACTERS_IMPORT"
            isPending={importMut.isPending || importUrlMut.isPending}
            onFile={(file) => importMut.mutateAsync(file).then(() => {})}
            onUrl={(input) => importUrlMut.mutateAsync(input).then(() => {})}
            urlLabelKey="RP.CHARACTERS_IMPORT_LINK"
            urlPlaceholderKey="RP.CHARACTERS_IMPORT_LINK_PLACEHOLDER"
          />
          <Button
            onClick={() => setView({ mode: "edit" })}
            className={RP_ACTION_BUTTON}
          >
            <Icon name="plus" className="size-4" />
            {t("RP.CHARACTERS_NEW")}
          </Button>
        </>
      }
      editor={
        view.mode === "edit" && (
          <CharacterEditor
            key={view.id}
            characterId={view.id}
            onSaved={() => setView({ mode: "list" })}
          />
        )
      }
    >
      {visible.map((c) => (
        <RpEntityRow
          createdAt={c.createdAt}
          updatedAt={c.updatedAt}
          key={c.id}
          selection={
            selectedIds
              ? {
                  checked: selectedIds.has(c.id),
                  onToggle: () =>
                    setSelectedIds(toggleRpSelected(selectedIds, c.id)),
                }
              : undefined
          }
          favorite={{
            on: c.isFavorite,
            onToggle: () =>
              favoriteMut.mutate({ id: c.id, isFavorite: !c.isFavorite }),
          }}
          onOpen={() => setView({ mode: "edit", id: c.id })}
          leading={<RpAvatar mediaId={c.avatarMediaId} name={c.name} />}
          name={c.name}
          description={c.description}
          actions={
            <RpExportMenu
              ariaLabel={t("RP.CHARACTERS_EXPORT")}
              items={[
                {
                  label: t("RP.EXPORT_PNG"),
                  onClick: () => handleExport(c.id, "png"),
                },
                {
                  label: t("RP.EXPORT_JSON"),
                  onClick: () => handleExport(c.id, "json"),
                },
                {
                  label: t("RP.EXPORT_CHARX"),
                  onClick: () => handleExport(c.id, "charx"),
                },
              ]}
            />
          }
          onDuplicate={() => duplicateMut.mutate(c.id)}
          onDelete={async () => {
            const choice = await confirmDelete(
              "COMMON.CONFIRM.DELETE_CHARACTER_TITLE",
              "COMMON.CONFIRM.DELETE_CHARACTER_DESC",
            );
            if (choice === "alt") deleteRelatedMut.mutate([c.id]);
            else if (choice) deleteMut.mutate(c.id);
          }}
        />
      ))}
    </RpListDialog>
  );
}
