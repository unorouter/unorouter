import { modelDisplayName } from "@/lib/api/pricing";
import type { PricingCatalogModel } from "@/openapi";

const UPPER_WORDS = new Set(["gpt", "glm", "ai", "vl", "moe"]);

// modelDisplayName returns the raw id when the description does not lead with the name.
export function compareName(m: {
  model_name: string;
  description?: string | null;
}): string {
  const name = modelDisplayName(m);
  if (name !== m.model_name.replace(/:free$/, "")) return name;
  return name
    .split("-")
    .map((word) =>
      UPPER_WORDS.has(word)
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

export function comboTitle(models: PricingCatalogModel[]): string {
  return models.map((m) => compareName(m)).join(" vs ");
}

export function comboModelList(
  models: PricingCatalogModel[],
  fromWord: string,
): string {
  return models
    .map((m) => `${compareName(m)} ${fromWord} ${m.vendor}`)
    .join(", ");
}
