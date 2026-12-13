import type { PricingCatalogModel, RankedModel } from "@/openapi";
import { COMPARE_PAIRS } from "./compare-pairs";

// Computed on the server so the overview page ships only the models it shows.
export type CompareCardModel = { name: string; vendor: string };
export type ComparePresetKey = "flagship" | "affordable" | "code" | "image";
export type ComparePreset = {
  key: ComparePresetKey;
  models: CompareCardModel[];
};

function card(m: PricingCatalogModel): CompareCardModel {
  return { name: m.model_name, vendor: m.vendor };
}

function topByRank(
  models: PricingCatalogModel[],
  rankMap: Map<string, RankedModel>,
  predicate: (m: PricingCatalogModel) => boolean,
): CompareCardModel[] {
  return models
    .filter(predicate)
    .sort((a, b) => {
      const ra = rankMap.get(a.model_name)?.rank ?? Number.POSITIVE_INFINITY;
      const rb = rankMap.get(b.model_name)?.rank ?? Number.POSITIVE_INFINITY;
      return ra - rb;
    })
    .slice(0, 3)
    .map(card);
}

function cheapest(
  models: PricingCatalogModel[],
  predicate: (m: PricingCatalogModel) => boolean,
): CompareCardModel[] {
  return models
    .filter((m) => predicate(m) && !m.is_free && m.input_price > 0)
    .sort((a, b) => a.input_price - b.input_price)
    .slice(0, 3)
    .map(card);
}

export function comparePresets(
  models: PricingCatalogModel[],
  rankMap: Map<string, RankedModel>,
): ComparePreset[] {
  const isText = (m: PricingCatalogModel) => m.type === "text";
  const isCode = (m: PricingCatalogModel) =>
    isText(m) &&
    (m.tags.some((tag) => /code|coder|coding/i.test(tag)) ||
      /cod(e|er|estral)|deepseek|qwen|glm|kimi/i.test(m.model_name));

  const codeModels = topByRank(models, rankMap, isCode);
  const flagship = topByRank(models, rankMap, isText);
  const presets: ComparePreset[] = [
    { key: "flagship", models: flagship },
    { key: "affordable", models: cheapest(models, isText) },
    { key: "code", models: codeModels.length > 0 ? codeModels : flagship },
    {
      key: "image",
      models: topByRank(models, rankMap, (m) => m.type === "image"),
    },
  ];
  return presets.filter((p) => p.models.length > 0);
}

export function popularPairs(
  models: PricingCatalogModel[],
): [CompareCardModel, CompareCardModel][] {
  const byName = new Map(models.map((m) => [m.model_name, m]));
  const pairs: [CompareCardModel, CompareCardModel][] = [];
  for (const pair of COMPARE_PAIRS) {
    const a = byName.get(pair[0]);
    const b = byName.get(pair[1]);
    if (a && b) pairs.push([card(a), card(b)]);
  }
  return pairs;
}
