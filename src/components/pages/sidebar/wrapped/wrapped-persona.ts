import type { IconName } from "@/lib/config/icons/icon-map";
import { quotaToDollars } from "@/lib/utils/format/number";

export type WrappedStats = {
  requests: number;
  free_requests?: number;
  models: number;
  quota: number;
  top_models?: { name: string; requests: number }[] | null;
};

export type PersonaKey = "EXPLORER" | "LOYALIST" | "FREE" | "POWER" | "REGULAR";

export const PERSONA_ICONS: Record<PersonaKey, IconName> = {
  EXPLORER: "globe",
  LOYALIST: "heart",
  FREE: "gift",
  POWER: "zap",
  REGULAR: "star",
};

// Checked in order, so the most distinctive trait wins.
export function pickPersona(stats: WrappedStats): PersonaKey {
  const top = stats.top_models?.[0];
  const topShare = top ? top.requests / stats.requests : 0;
  const freeShare = (stats.free_requests ?? 0) / stats.requests;
  if (quotaToDollars(stats.quota) >= 100) return "POWER";
  if (stats.models >= 25) return "EXPLORER";
  if (topShare >= 0.6) return "LOYALIST";
  if (freeShare >= 0.9) return "FREE";
  return "REGULAR";
}

export function hourPersonaKey(hour: number) {
  if (hour < 5) return "WRAPPED.HOUR_NIGHT";
  if (hour < 11) return "WRAPPED.HOUR_MORNING";
  if (hour < 18) return "WRAPPED.HOUR_DAY";
  return "WRAPPED.HOUR_EVENING";
}
