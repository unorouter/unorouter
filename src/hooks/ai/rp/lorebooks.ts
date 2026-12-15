"use client";

import { useApiMutation } from "@/lib/react-query/hooks";

import { msg } from "@/lib/config/constants";
import { jsPluginStore } from "@/lib/db/client/data/rp/js-plugins";
import {
  lorebookStore,
  lorebookEntryStore,
  reuseOrInsertLorebook,
  readLocalLorebook,
  upsertLocalLorebookBundle,
  upsertLocalLorebookEntry,
  presetStore,
} from "@/lib/db/client/data/rp/rp";
import type { LorebookRow } from "@/lib/db/schema/rows";
import { queryKeys } from "@/lib/react-query/keys";
import { rec, uid } from "@/lib/utils/base";
import { dayjs } from "@/lib/utils/format/date";
import type {
  LorebookBody,
  LorebookEntryBody,
  LorebookInjectionRole,
} from "@/lib/validation/rp";
import { makeRpEntity, readJsonFile } from "./factory";
import { runUrlImport } from "./use-url-import";

const lorebooks = makeRpEntity<
  LorebookRow,
  Record<string, unknown>,
  Record<string, unknown>,
  NonNullable<Awaited<ReturnType<typeof readLocalLorebook>>>
>({
  listKey: queryKeys.lorebooks,
  itemKey: queryKeys.lorebook,
  store: { ...lorebookStore, get: readLocalLorebook },
  cloneEntity: async (detail, newId, copyName) => {
    const now = dayjs().toDate();
    const { entries, ...book } = detail;
    const lorebook = {
      ...book,
      id: newId,
      name: copyName,
      createdAt: now,
      updatedAt: now,
    };
    const clonedEntries = (entries ?? []).map((e) => ({
      ...e,
      id: uid(),
      lorebookId: newId,
      createdAt: now,
      updatedAt: now,
    }));
    await upsertLocalLorebookBundle({
      lorebook: lorebook,
      entries: clonedEntries,
    });
  },
});

export const useLorebooksQuery = lorebooks.useList;
export const useLorebookQuery = lorebooks.useItem;
export const useCreateLorebookMutation = lorebooks.useCreate;
export const useDeleteLorebookMutation = lorebooks.useDelete;
export const useDeleteLorebooksMutation = lorebooks.useDeleteMany;
export const useDuplicateLorebookMutation = lorebooks.useDuplicate;

export function useUpdateLorebookMutation() {
  return useApiMutation({
    mutationFn: async (args: { id: string; body: LorebookBody }) => {
      const existing = await readLocalLorebook(args.id);
      if (!existing) throw new Error("not-found");
      const now = dayjs().toDate();
      const { entries: _entries, ...existingRow } = existing;
      const updated = { ...existingRow, ...args.body, updatedAt: now };
      await lorebookStore.upsert(updated);
      return updated;
    },
    invalidates: (args) => [queryKeys.lorebooks(), queryKeys.lorebook(args.id)],
    successKey: "COMMON.SAVED",
  });
}

// A card with an empty character_book reaches here when a download is labelled a lorebook.
function isCharacterCard(raw: unknown): boolean {
  const card = rec(raw);
  const spec = card?.spec;
  return (
    (typeof spec === "string" && spec.startsWith("chara_card")) ||
    typeof rec(card?.data)?.first_mes === "string"
  );
}

export function useImportLorebookMutation() {
  return useApiMutation({
    mutationFn: async (file: File) => {
      const raw = await readJsonFile(file, msg("ERRORS.LOREBOOK_FILE_INVALID"));
      const lbImport = await import("@/lib/ai/rp/lorebook-import");
      const parsed = lbImport.parseLorebookJson(
        raw,
        file.name.replace(/\.[^.]+$/, ""),
      );
      if (!parsed)
        throw new Error(
          msg(
            isCharacterCard(raw)
              ? "ERRORS.LOREBOOK_FILE_IS_CARD"
              : "ERRORS.LOREBOOK_FILE_INVALID",
          ),
        );
      const ids: string[] = [];
      for (const part of lbImport.splitMergedLorebook(parsed))
        ids.push((await reuseOrInsertLorebook(part)).id);
      return { id: ids[0]! };
    },
    invalidates: [queryKeys.lorebooks()],
  });
}

export function useCreateLorebookEntryMutation(lorebookId: string) {
  return useApiMutation({
    mutationFn: async (body: LorebookEntryBody) => {
      const now = dayjs().toDate();
      const lb = await readLocalLorebook(lorebookId);
      const nextOrder =
        (lb?.entries.reduce((m, e) => Math.max(m, e.orderIndex ?? 0), -1) ??
          -1) + 1;
      const row = {
        ...body,
        orderIndex: body.orderIndex || nextOrder,
        id: uid(),
        lorebookId,
        createdAt: now,
        updatedAt: now,
      };
      await upsertLocalLorebookEntry(row);
      return row;
    },
    invalidates: [queryKeys.lorebook(lorebookId)],
    successKey: "COMMON.SAVED",
  });
}

export function useUpdateLorebookEntryMutation(lorebookId: string) {
  return useApiMutation({
    mutationFn: async (args: { entryId: string; body: LorebookEntryBody }) => {
      const now = dayjs().toDate();
      const lb = await readLocalLorebook(lorebookId);
      const existing = lb?.entries.find((e) => e.id === args.entryId);
      const updated = {
        ...(existing ?? {}),
        id: args.entryId,
        lorebookId,
        ...args.body,
        updatedAt: now,
      };
      await upsertLocalLorebookEntry(updated);
      return updated;
    },
    invalidates: [queryKeys.lorebook(lorebookId)],
    successKey: "COMMON.SAVED",
  });
}

export function useSetLorebookEntriesRoleMutation(lorebookId: string) {
  return useApiMutation({
    mutationFn: async (role: LorebookInjectionRole) => {
      const now = dayjs().toDate();
      const lb = await readLocalLorebook(lorebookId);
      if (!lb) return { count: 0 };
      const targets = lb.entries.filter((e) => e.injectionRole !== role);
      for (const entry of targets) {
        await upsertLocalLorebookEntry({
          ...entry,
          injectionRole: role,
          updatedAt: now,
        });
      }
      return { count: targets.length };
    },
    invalidates: [queryKeys.lorebook(lorebookId)],
    successKey: "COMMON.SAVED",
  });
}

export function useReorderLorebookEntriesMutation(lorebookId: string) {
  return useApiMutation({
    mutationFn: async (orderedIds: string[]) => {
      const now = dayjs().toDate();
      const lb = await readLocalLorebook(lorebookId);
      if (!lb) return;
      const byId = new Map(lb.entries.map((e) => [e.id, e]));
      for (let i = 0; i < orderedIds.length; i++) {
        const existing = byId.get(orderedIds[i]);
        if (!existing) continue;
        await upsertLocalLorebookEntry({
          ...existing,
          orderIndex: i,
          updatedAt: now,
        });
      }
    },
    invalidates: [queryKeys.lorebook(lorebookId)],
  });
}

export function useDeleteLorebookEntryMutation(lorebookId: string) {
  return useApiMutation({
    mutationFn: async (entryId: string) => {
      await lorebookEntryStore.drop(entryId);
      return { id: entryId };
    },
    invalidates: [queryKeys.lorebook(lorebookId)],
  });
}

export function useImportLorebookFromUrlMutation() {
  return useApiMutation({
    mutationFn: (input: string) =>
      runUrlImport(input, async (results) => {
        // A plugin URL carries exactly one script, so the first wins; the
        // remaining branches gather across every item, since one URL can bring
        // a preset and its books together.
        const plugin = results.flatMap((r) =>
          r.kind === "plugin" && r.plugin ? [r.plugin] : [],
        )[0];
        if (plugin) {
          const now = dayjs().toDate();
          await jsPluginStore.upsert({
            id: uid(),
            name: plugin.name,
            script: plugin.script,
            kind: "janitor",
            enabled: true,
            createdAt: now,
            updatedAt: now,
          });
          return {
            importedAsPlugin: plugin.name,
            importedAsPreset: null,
          };
        }
        const preset = results.flatMap((r) =>
          "preset" in r ? [r.preset] : [],
        )[0];
        if (preset) {
          const now = dayjs().toDate();
          await presetStore.upsert({
            id: uid(),
            name: preset.name,
            promptTemplate: preset.promptTemplate,
            createdAt: now,
            updatedAt: now,
          });
        }
        const books = results.flatMap((r) =>
          "lorebooks" in r ? r.lorebooks : [],
        );
        if (books.length === 0 && preset) {
          return { importedAsPlugin: null, importedAsPreset: preset.name };
        }
        if (books.length === 0) {
          const withheld = results
            .flatMap((r) => ("skipped" in r ? r.skipped : []))
            .map((sk) => sk.title)
            .join(", ");
          throw new Error(
            withheld
              ? `${msg("ERRORS.CARD_IMPORT_LOREBOOK_PRIVATE")}: ${withheld}`
              : msg("ERRORS.CARD_IMPORT_FETCH_FAILED"),
          );
        }
        for (const book of books) await reuseOrInsertLorebook(book);
        return {
          importedAsPlugin: null,
          importedAsPreset: preset?.name ?? null,
        };
      }),
    invalidates: [
      queryKeys.lorebooks(),
      queryKeys.jsPlugins(),
      queryKeys.presets(),
    ],
  });
}
