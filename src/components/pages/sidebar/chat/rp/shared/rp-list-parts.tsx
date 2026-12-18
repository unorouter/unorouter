"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { confirm } from "@/components/ui/confirm";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/config/icons/icon-map";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useMediaFocal, useMediaSrc } from "@/hooks/ai/use-media-src";
import { cn } from "@/lib/utils";
import { dayjs, formatRelativeUnix } from "@/lib/utils/format/date";
import type { TranslationKey } from "@/lib/config/constants";
import type { EntityEditId } from "@/lib/types";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useRef, useState } from "react";

export const RP_ACTION_BUTTON = "max-sm:h-8 max-sm:px-2 max-sm:text-xs";

export function RpAvatar(props: {
  mediaId: string | null | undefined;
  name: string;
  className?: string;
}) {
  const src = useMediaSrc(props.mediaId);
  const objectPosition = useMediaFocal(props.mediaId);
  return (
    <Avatar className={props.className ?? "size-10"}>
      {/* A plain img, not AvatarImage: base-ui 1.7.0 re-runs its loading-status
          effect on every render for a blob: URL and blows the update depth, which
          crashes the whole list as soon as one avatar is present. */}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- local blob URL, next/image cannot optimize it
        <img
          src={src}
          alt={props.name}
          className="absolute inset-0 aspect-square size-full rounded-full object-cover"
          style={{ objectPosition }}
        />
      )}
      <AvatarFallback>{props.name?.[0]?.toUpperCase() ?? "?"}</AvatarFallback>
    </Avatar>
  );
}

export async function confirmRpDelete(
  t: ReturnType<typeof useTranslations<never>>,
  titleKey: TranslationKey,
  descKey: TranslationKey,
): Promise<boolean> {
  return confirm({
    title: t(titleKey),
    description: t(descKey),
    confirmLabel: t("COMMON.DELETE"),
    cancelLabel: t("COMMON.CANCEL"),
    destructive: true,
  });
}

export function RpEmptyCard(props: { labelKey: TranslationKey }) {
  const t = useTranslations();
  return (
    <Card className="py-10 text-center text-sm text-muted-foreground">
      {t(props.labelKey)}
    </Card>
  );
}

function toUnix(
  value: Date | string | number | null | undefined,
): number | null {
  if (value == null) return null;
  const ms = value instanceof Date ? value.getTime() : dayjs(value).valueOf();
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}

// Relative, and only shows "edited" when the row actually changed after it was
// created: every import writes both stamps in the same tick, so printing both
// unconditionally would put the same value on the line twice.
function RpEntityDates(props: {
  created: Date | string | number | null | undefined;
  updated: Date | string | number | null | undefined;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const created = toUnix(props.created);
  const updated = toUnix(props.updated);
  if (created === null && updated === null) return null;
  const edited = created !== null && updated !== null && updated - created > 60;
  return (
    <span className="truncate text-[11px] text-muted-foreground/70">
      {created !== null &&
        t("RP.LIST_CREATED", { when: formatRelativeUnix(created, locale) })}
      {edited && updated !== null && (
        <>
          {created !== null && " · "}
          {t("RP.LIST_EDITED", { when: formatRelativeUnix(updated, locale) })}
        </>
      )}
    </span>
  );
}

export function RpRowButton(props: {
  icon: IconName;
  label: string;
  onClick: () => void;
  iconClassName?: string;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={props.label}
      onClick={(e) => {
        e.stopPropagation();
        props.onClick();
      }}
    >
      <Icon name={props.icon} className={cn("size-4", props.iconClassName)} />
    </Button>
  );
}

export function RpEntityRow(props: {
  onOpen: () => void;
  name: ReactNode;
  description?: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
  favorite?: { on: boolean; onToggle: () => void };
  createdAt?: Date | string | number | null;
  updatedAt?: Date | string | number | null;
  onDuplicate?: () => void | Promise<void>;
  onDelete: () => void | Promise<void>;
  // Set while the list is in select mode: a click toggles the row instead of opening it.
  selection?: { checked: boolean; onToggle: () => void };
}) {
  const t = useTranslations();
  const selection = props.selection;
  return (
    <Card
      // shrink-0 because the list is a flex column: without it a long list
      // compresses every row to a fraction of its content height and the text
      // of one row renders over the next.
      className="flex shrink-0 cursor-pointer flex-row items-center gap-3 p-3 transition-colors hover:bg-accent max-sm:flex-wrap"
      onClick={selection ? selection.onToggle : props.onOpen}
    >
      {selection && (
        <Checkbox
          checked={selection.checked}
          onCheckedChange={selection.onToggle}
          onClick={(e) => e.stopPropagation()}
          aria-label={t("CHAT.SELECT")}
        />
      )}
      {props.leading}
      {/* Beside four buttons a phone showed about six characters of the name. */}
      <div className="flex min-w-0 flex-1 flex-col max-sm:basis-[calc(100%-3.25rem)]">
        <span className="truncate text-sm font-medium">{props.name}</span>
        {props.description != null && props.description !== "" && (
          <span className="truncate text-xs text-muted-foreground">
            {props.description}
          </span>
        )}
        <RpEntityDates created={props.createdAt} updated={props.updatedAt} />
      </div>
      {!selection && (
        <div className="flex shrink-0 items-center gap-1 max-sm:ml-auto">
          {props.favorite && (
            <RpRowButton
              icon="star"
              label={t(props.favorite.on ? "RP.UNFAVORITE" : "RP.FAVORITE")}
              onClick={props.favorite.onToggle}
              iconClassName={
                props.favorite.on ? "fill-current text-amber-500" : undefined
              }
            />
          )}
          {props.actions}
          {props.onDuplicate && (
            <RpRowButton
              icon="copy"
              label={t("RP.DUPLICATE")}
              onClick={() => void props.onDuplicate!()}
            />
          )}
          <RpRowButton
            icon="trash-2"
            label={t("COMMON.DELETE")}
            onClick={() => void props.onDelete()}
          />
        </div>
      )}
    </Card>
  );
}

export function RpImportControl(props: {
  accept?: string;
  labelKey: TranslationKey;
  isPending: boolean;
  onFile?: (file: File) => Promise<void>;
  onUrl?: (input: string) => Promise<void>;
  urlLabelKey?: TranslationKey;
  urlPlaceholderKey?: TranslationKey;
}) {
  const t = useTranslations();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState("");
  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={props.accept}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file || !props.onFile) return;
          e.target.value = "";
          await props.onFile(file).catch(() => {});
        }}
        className="hidden"
      />
      {props.onFile && (
        <Button
          variant="outline"
          onClick={() => {
            fileInputRef.current?.click();
          }}
          disabled={props.isPending}
          className={RP_ACTION_BUTTON}
        >
          <Icon name="upload" className="size-4" />
          {t(props.labelKey)}
        </Button>
      )}
      {/* Held open while pending so progress and errors stay visible. */}
      {props.onUrl && (
        <Popover
          open={linkOpen}
          onOpenChange={(open) => setLinkOpen(open || props.isPending)}
        >
          <PopoverTrigger
            render={<Button variant="outline" className={RP_ACTION_BUTTON} />}
          >
            <Icon name="link" className="size-4" />
            {t(props.urlLabelKey ?? props.labelKey)}
          </PopoverTrigger>
          <PopoverContent align="start" className="gap-2">
            <Input
              value={url}
              placeholder={
                props.urlPlaceholderKey ? t(props.urlPlaceholderKey) : undefined
              }
              onChange={(e) => setUrl(e.target.value)}
            />
            <Button
              disabled={props.isPending || url.trim() === ""}
              onClick={async () => {
                try {
                  await props.onUrl!(url.trim());
                  setUrl("");
                  setLinkOpen(false);
                } catch {
                  setLinkOpen(true);
                }
              }}
            >
              {props.isPending && (
                <Icon name="loader" className="size-4 animate-spin" />
              )}
              {props.isPending
                ? t("RP.IMPORT_FETCHING")
                : t("RP.CHARACTERS_IMPORT_FROM_LINK")}
            </Button>
            {props.isPending && (
              <p className="text-xs text-muted-foreground">
                {t("RP.IMPORT_FETCHING_HINT")}
              </p>
            )}
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}

export function RpExportMenu(props: {
  ariaLabel: string;
  items: Array<{ label: string; onClick: () => void }>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={props.ariaLabel}
            onClick={(e) => e.stopPropagation()}
          />
        }
      >
        <Icon name="download" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        {props.items.map((item) => (
          <DropdownMenuItem key={item.label} onClick={item.onClick}>
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function toggleRpSelected(ids: Set<string>, id: string): Set<string> {
  const next = new Set(ids);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function rpFilter<T>(
  rows: T[] | null | undefined,
  query: string,
  fields: (row: T) => (string | null | undefined)[],
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows ?? [];
  return (rows ?? []).filter((row) =>
    fields(row).some((v) => (v ?? "").toLowerCase().includes(q)),
  );
}

export function RpListDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titleKey: TranslationKey;
  // Replaces the title while an editor is open; onBack shows a back button.
  title?: ReactNode;
  onBack?: () => void;
  className?: string;
  emptyKey: TranslationKey;
  isEmpty: boolean;
  editingId: EntityEditId;
  query: string;
  setQuery: (value: string) => void;
  actions?: ReactNode;
  actionsClassName?: string;
  editor: ReactNode;
  children: ReactNode;
  // Bulk delete: ids is null outside select mode; visibleIds is the filtered list.
  selection?: {
    ids: Set<string> | null;
    visibleIds: string[];
    onChange: (ids: Set<string> | null) => void;
    onDelete: (ids: string[]) => void;
    isPending: boolean;
  };
}) {
  const t = useTranslations();
  const selection = props.selection;
  const selectedIds = selection?.ids ?? null;
  const allSelected =
    selectedIds !== null &&
    selection !== undefined &&
    selection.visibleIds.length > 0 &&
    selection.visibleIds.every((id) => selectedIds.has(id));

  return (
    <Dialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open) selection?.onChange(null);
        props.onOpenChange(open);
      }}
    >
      <DialogContent
        className={cn(
          "flex max-h-[85svh] flex-col overflow-x-hidden sm:max-w-xl",
          props.className,
        )}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {props.onBack && (
              <Button variant="ghost" size="icon-sm" onClick={props.onBack}>
                <Icon name="arrow-left" className="size-4" />
              </Button>
            )}
            {props.title ?? t(props.titleKey)}
          </DialogTitle>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div
            className={
              props.actionsClassName ??
              "flex flex-wrap items-center gap-2 sm:justify-end"
            }
          >
            {props.actions}
          </div>

          {/* The dialog itself does not scroll, so an editor taller than the
              viewport needs its own scroller or its footer is unreachable. */}
          {props.editingId && (
            <div className="min-h-0 flex-1 overflow-y-auto">{props.editor}</div>
          )}

          {!props.editingId && (
            <>
              <Input
                value={props.query}
                onChange={(e) => props.setQuery(e.target.value)}
                placeholder={t("RP.LIST_SEARCH")}
                aria-label={t("RP.LIST_SEARCH")}
              />

              {selection && !props.isEmpty && (
                <div className="flex items-center justify-between gap-2">
                  {selectedIds ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        selection.onChange(
                          allSelected
                            ? new Set()
                            : new Set(selection.visibleIds),
                        )
                      }
                    >
                      {allSelected
                        ? t("CHAT.SELECT_NONE")
                        : t("CHAT.SELECT_ALL")}
                    </Button>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2">
                    {selectedIds && (
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={selectedIds.size === 0 || selection.isPending}
                        onClick={() => selection.onDelete([...selectedIds])}
                      >
                        {t("CHAT.DELETE_SELECTED", { count: selectedIds.size })}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        selection.onChange(selectedIds ? null : new Set())
                      }
                    >
                      {selectedIds ? t("COMMON.CANCEL") : t("CHAT.SELECT")}
                    </Button>
                  </div>
                </div>
              )}

              {props.isEmpty && <RpEmptyCard labelKey={props.emptyKey} />}

              {/* The ROWS scroll, not the dialog: an import can bring many items
                  at once, and scrolling the whole card pushes the search box and
                  the import buttons off screen. */}
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
                {props.children}
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
