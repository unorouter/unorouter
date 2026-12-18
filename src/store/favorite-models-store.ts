import { jotaiCookieStorage } from "@/lib/config/table/table-storage";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

const favoriteModelsStorageAtom = atomWithStorage<string[]>(
  "favorite-models",
  [],
  jotaiCookieStorage,
);

export const favoriteModelsAtom = atom((get) => {
  const value = get(favoriteModelsStorageAtom);
  return Array.isArray(value) ? value : [];
});

export const toggleFavoriteModelAtom = atom(null, (get, set, model: string) => {
  const current = get(favoriteModelsAtom);
  set(
    favoriteModelsStorageAtom,
    current.includes(model)
      ? current.filter((m) => m !== model)
      : [...current, model],
  );
});
