"use client";

import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import { useRankingsQuery } from "@/hooks/models/rankings-hook";
import { useRouter } from "@/i18n/navigation";
import type { PricingCatalogModel, RankedModel } from "@/openapi";
import { modelSlug } from "@/lib/utils/base";
import { useTranslations } from "next-intl";
import {
  type ComparePerf,
  type CompareRank,
  ComparisonTable,
} from "./comparison-table";
import { CompareBreadcrumb } from "./compare-breadcrumb";
import { ModelPicker } from "./model-picker";
import { PopularPairs } from "./popular-pairs";
import { PresetCards } from "./preset-cards";

function useCompareNav() {
  const router = useRouter();
  return (names: string[]) => {
    if (names.length === 0) {
      router.push("/compare");
      return;
    }
    router.push({
      pathname: "/compare/[...slugs]",
      params: { slugs: names.map(modelSlug) },
    });
  };
}

export function CompareLanding() {
  const t = useTranslations();
  const goTo = useCompareNav();
  const models = usePricingBrowseQuery().data?.models ?? [];
  const rankings = useRankingsQuery("week");
  const rankMap = new Map<string, RankedModel>(
    (rankings.data?.models ?? []).map((row) => [row.model_name, row]),
  );

  return (
    <div className="mx-auto max-w-6xl px-6 pt-24 pb-16">
      <CompareBreadcrumb />
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">
        {t("MODELS.COMPARE.TITLE")}
      </h1>
      <p className="text-muted-foreground mb-8 text-sm">
        {t("MODELS.COMPARE.SUBTITLE")}
      </p>
      <PresetCards models={models} rankMap={rankMap} onSelect={goTo} />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ModelPicker
          selected={[]}
          onAdd={(name) => goTo([name])}
          variant="slot"
        />
        <ModelPicker
          selected={[]}
          onAdd={(name) => goTo([name])}
          variant="slot"
        />
      </div>
      <PopularPairs models={models} />
    </div>
  );
}

// Rendered with server data only, so a pair page never ships the whole catalog.
export function ComparePairControls(props: {
  models: PricingCatalogModel[];
  ranks: CompareRank[];
  perfs: ComparePerf[];
  providers: { model_name: string; count: number }[];
}) {
  const t = useTranslations();
  const goTo = useCompareNav();
  const selectedNames = props.models.map((m) => m.model_name);

  return (
    <>
      <div className="mb-6 flex items-center gap-2">
        <ModelPicker
          selected={selectedNames}
          onAdd={(name) => goTo([...selectedNames, name])}
        />
        <button
          type="button"
          onClick={() => goTo([])}
          className="text-muted-foreground hover:text-foreground font-mono text-sm"
        >
          {t("MODELS.COMPARE.CLEAR")}
        </button>
      </div>
      <ComparisonTable
        models={props.models}
        rankMap={new Map(props.ranks.map((row) => [row.model_name, row]))}
        perfMap={new Map(props.perfs.map((row) => [row.model_name, row]))}
        providerMap={
          new Map(props.providers.map((row) => [row.model_name, row.count]))
        }
        onRemove={(name) => goTo(selectedNames.filter((n) => n !== name))}
      />
    </>
  );
}
