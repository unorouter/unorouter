import { NONE_VALUE } from "@/lib/config/constants";

// What a new chat starts with. An untouched picker follows the entity marked as
// default, NONE_VALUE is the user picking none on purpose.
export function loadoutId(
  picked: string | null | undefined,
  rows: readonly { id: string; isDefault: boolean }[] | null | undefined,
): string | null {
  if (picked === NONE_VALUE) return null;
  return picked ?? rows?.find((r) => r.isDefault)?.id ?? null;
}
