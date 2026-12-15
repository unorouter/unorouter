"use client";

import { SortableList } from "@/components/elements/dnd/sortable-list";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import {
  useDeleteLorebookEntryMutation,
  useLorebookQuery,
  useReorderLorebookEntriesMutation,
  useSetLorebookEntriesRoleMutation,
} from "@/hooks/ai/rp/lorebooks";
import type { EntityEditId } from "@/lib/types";
import { LOREBOOK_INJECTION_ROLES } from "@/lib/validation/rp";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  INJECTION_ROLE_LABEL_KEY,
  LorebookEntryForm,
} from "./lorebook-entry-form";
import { confirmRpDelete, RpRowButton } from "../shared/rp-list-parts";

const ENTRY_PAGE = 100;

export function LorebookEntries(props: { lorebookId: string }) {
  const t = useTranslations();
  const lbQuery = useLorebookQuery(props.lorebookId);
  const deleteMut = useDeleteLorebookEntryMutation(props.lorebookId);
  const reorderMut = useReorderLorebookEntriesMutation(props.lorebookId);
  const setRoleMut = useSetLorebookEntriesRoleMutation(props.lorebookId);

  const [editingId, setEditingId] = useState<EntityEditId>(null);
  const [shown, setShown] = useState(ENTRY_PAGE);
  // Thousands of draggable rows froze the tab, so only a page is drawn.
  const sorted = [...(lbQuery.data?.entries ?? [])].sort(
    (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0),
  );
  const hidden = sorted.slice(shown);

  const editingEntry =
    editingId && editingId !== "new"
      ? (lbQuery.data?.entries.find((x) => x.id === editingId) ?? null)
      : null;

  const handleDelete = async (id: string) => {
    const ok = await confirmRpDelete(
      t,
      "COMMON.CONFIRM.DELETE_LOREBOOK_ENTRY_TITLE",
      "COMMON.CONFIRM.DELETE_LOREBOOK_ENTRY_DESC",
    );
    if (!ok) return;
    deleteMut.mutate(id);
  };

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-foreground text-lg font-medium">
          {t("RP.LOREBOOK_ENTRIES_TITLE")}
        </h2>
        <div className="flex items-center gap-2">
          {(lbQuery.data?.entries.length ?? 0) > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" size="sm" />}
                disabled={setRoleMut.isPending}
              >
                <Icon name="users" className="size-4" />
                {t("RP.LOREBOOK_ENTRIES_SET_ROLE")}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {LOREBOOK_INJECTION_ROLES.map((role) => (
                  <DropdownMenuItem
                    key={role}
                    onClick={() => setRoleMut.mutate(role)}
                  >
                    {t(INJECTION_ROLE_LABEL_KEY[role])}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button
            onClick={() => {
              setEditingId("new");
            }}
            size="sm"
          >
            <Icon name="plus" className="size-4" />
            {t("RP.LOREBOOK_ENTRY_NEW")}
          </Button>
        </div>
      </div>

      {editingId && (
        <LorebookEntryForm
          key={editingId}
          lorebookId={props.lorebookId}
          editingId={editingId}
          entry={editingEntry}
          onDone={() => setEditingId(null)}
        />
      )}

      {!editingId && lbQuery.data?.entries && (
        <SortableList
          items={sorted.slice(0, shown)}
          onReorder={(orderedIds) =>
            reorderMut.mutate([...orderedIds, ...hidden.map((e) => e.id)])
          }
          renderItem={(e, handle) => (
            <Card
              className="hover:bg-accent flex cursor-pointer flex-row items-start gap-2 p-3 transition-colors"
              onClick={() => {
                setEditingId(e.id);
              }}
            >
              <div onClick={(ev) => ev.stopPropagation()}>{handle}</div>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-center gap-1.5">
                  {e.constant && (
                    <span className="bg-primary/15 text-primary inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium">
                      {t("RP.LOREBOOK_ENTRY_CONSTANT")}
                    </span>
                  )}
                  <span className="truncate text-sm font-medium">
                    {e.comment ||
                      (e.constant
                        ? t("RP.LOREBOOK_ENTRY_ALWAYS_LABEL")
                        : (e.keys ?? []).join(", ") ||
                          t("RP.LOREBOOK_ENTRY_NO_KEYS"))}
                  </span>
                </div>
                <span className="text-muted-foreground line-clamp-2 text-xs">
                  {e.content}
                </span>
              </div>
              <RpRowButton
                icon="trash-2"
                label={t("COMMON.DELETE")}
                onClick={() => handleDelete(e.id)}
              />
            </Card>
          )}
        />
      )}
      {!editingId && hidden.length > 0 && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShown(shown + ENTRY_PAGE)}
        >
          {t("RP.LOREBOOK_ENTRIES_SHOW_MORE", { count: hidden.length })}
        </Button>
      )}
    </Card>
  );
}
