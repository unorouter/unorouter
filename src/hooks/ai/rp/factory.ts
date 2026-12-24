"use client";

import { useApiMutation } from "@/lib/react-query/hooks";
import { safeJsonParse, uid } from "@/lib/utils/base";
import { dayjs } from "@/lib/utils/format/date";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { LocalAnyRow, LocalRowInput } from "@/lib/types";
import { chatLoadoutAtom, chatStore } from "@/store/chat-store";

export function makeRpEntity<
  TItem extends LocalAnyRow,
  TCreateBody extends LocalRowInput,
  TUpdateBody extends LocalRowInput,
  TDetail extends LocalAnyRow = TItem,
>(opts: {
  listKey: () => readonly unknown[];
  itemKey: (id: string) => readonly unknown[];
  store: {
    list: () => Promise<TItem[] | null>;
    get: (id: string) => Promise<TDetail | null>;
    upsert: (row: LocalAnyRow) => Promise<void>;
    drop: (id: string) => Promise<void>;
    update: (id: string, patch: LocalRowInput) => Promise<void>;
  };
  // Set for entities with a default switch: the loadout field it steers.
  defaultSlot?: "personaId" | "presetId";
  cloneEntity?: (
    detail: TDetail,
    newId: string,
    copyName: string,
  ) => Promise<void>;
}) {
  const store = opts.store;
  // One default at a time, and new chats follow it at once.
  const applyDefault = async (id: string) => {
    const slot = opts.defaultSlot;
    if (!slot) return [];
    const former = ((await store.list()) ?? [])
      .filter((row) => row.isDefault === true && row.id !== id)
      .map((row) => row.id);
    for (const other of former) await store.update(other, { isDefault: false });
    chatStore.set(chatLoadoutAtom, {
      ...chatStore.get(chatLoadoutAtom),
      [slot]: null,
    });
    return former;
  };
  const dropItems = (qc: QueryClient, ids: string[]) => {
    for (const id of ids) qc.removeQueries({ queryKey: opts.itemKey(id) });
  };
  return {
    useList: () => {
      return useQuery({
        queryKey: opts.listKey(),
        queryFn: async () => (await store.list()) ?? [],
      });
    },

    useItem: (id: string | undefined) => {
      return useQuery({
        queryKey: opts.itemKey(id ?? ""),
        queryFn: async () => {
          if (!id) throw new Error("not-found");
          const item = await store.get(id);
          if (!item) throw new Error("not-found");
          return item;
        },
        enabled: !!id,
      });
    },

    useCreate: () =>
      useApiMutation({
        mutationFn: async (args: { body: TCreateBody }) => {
          const now = dayjs().toDate();
          const id = uid();
          await store.upsert({
            ...args.body,
            id,
            createdAt: now,
            updatedAt: now,
          });
          const former =
            args.body.isDefault === true ? await applyDefault(id) : [];
          return { id, former };
        },
        invalidates: [opts.listKey()],
        onSuccess: (data, _args, qc) => dropItems(qc, data.former),
        successKey: "COMMON.SAVED",
      }),

    useUpdate: () =>
      useApiMutation({
        mutationFn: async (args: { id: string; body: TUpdateBody }) => {
          const existing = await store.get(args.id);
          if (!existing) throw new Error("not-found");
          await store.upsert({
            ...existing,
            ...args.body,
            updatedAt: dayjs().toDate(),
          });
          const former =
            args.body.isDefault === true && existing.isDefault !== true
              ? await applyDefault(args.id)
              : [];
          return { id: args.id, former };
        },
        invalidates: (args) => [opts.listKey(), opts.itemKey(args.id)],
        onSuccess: (data, _args, qc) => dropItems(qc, data.former),
        successKey: "COMMON.SAVED",
      }),

    useDelete: () =>
      useApiMutation({
        mutationFn: async (id: string) => {
          await store.drop(id);
          return { id };
        },
        invalidates: [opts.listKey()],
        onSuccess: (_data, id, qc) =>
          qc.removeQueries({ queryKey: opts.itemKey(id) }),
      }),

    useDeleteMany: () =>
      useApiMutation({
        mutationFn: async (ids: string[]) => {
          for (const id of ids) await store.drop(id);
          return { ids };
        },
        invalidates: [opts.listKey()],
        onSuccess: (_data, ids, qc) => {
          for (const id of ids)
            qc.removeQueries({ queryKey: opts.itemKey(id) });
        },
      }),

    useDuplicate: () => {
      const t = useTranslations();
      return useApiMutation({
        mutationFn: async (id: string) => {
          const detail = await store.get(id);
          if (!detail) throw new Error("not-found");
          const newId = uid();
          const srcName = detail.name;
          const copyName =
            `${typeof srcName === "string" ? srcName : ""} ${t("RP.COPY_SUFFIX")}`.trim();
          if (opts.cloneEntity) {
            await opts.cloneEntity(detail, newId, copyName);
          } else {
            const now = dayjs().toDate();
            await store.upsert({
              ...detail,
              id: newId,
              name: copyName,
              ...(opts.defaultSlot ? { isDefault: false } : {}),
              createdAt: now,
              updatedAt: now,
            });
          }
          return { id: newId };
        },
        invalidates: [opts.listKey()],
      });
    },
  };
}

export async function readJsonFile(
  file: File,
  error: string,
): Promise<unknown> {
  const raw = safeJsonParse<unknown>(await file.text(), undefined);
  if (raw === undefined) throw new Error(error);
  return raw;
}
