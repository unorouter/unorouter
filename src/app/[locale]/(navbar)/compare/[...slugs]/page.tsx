import { CompareBreadcrumb } from "@/components/pages/navbar/models/compare/compare-breadcrumb";
import {
  CompareLanding,
  ComparePairControls,
} from "@/components/pages/navbar/models/compare/compare-page";
import {
  COMPARE_PAIRS,
  compareHref,
} from "@/components/pages/navbar/models/compare/compare-pairs";
import {
  CompareSummary,
  tokenPrices,
} from "@/components/pages/navbar/models/compare/compare-summary";
import {
  comboModelList,
  comboTitle,
  compareName,
} from "@/components/pages/navbar/models/compare/compare-text";
import { localeUrl } from "@/i18n/navigation";
import { emptyComparePairData, getComparePairData } from "@/lib/api/page-data";
import { APP_VALUES } from "@/lib/config/constants";
import { JsonLd } from "@/lib/seo/json-ld";
import {
  getPageMetadata,
  MODEL_PAGE_LOCALES,
  notFoundMetadata,
  ogBadge,
} from "@/lib/seo/metadata";
import { buildBreadcrumbListSchema } from "@/lib/seo/structured-data";
import { modelSlug } from "@/lib/utils/base";
import { formatPrice, formatTokenCount } from "@/lib/utils/format/number";
import { serverLocale } from "@/lib/utils/server";
import type { PricingCatalogModel } from "@/openapi";
import type { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

function pairDescription(
  t: ReturnType<typeof useTranslations<never>>,
  locale: string,
  models: PricingCatalogModel[],
) {
  const a = models[0];
  const b = models[1];
  const pa = a ? tokenPrices(a) : null;
  const pb = b ? tokenPrices(b) : null;
  if (models.length !== 2 || !a || !b || !pa || !pb) {
    return t("MODELS.COMPARE.META.DESCRIPTION_COMBO", {
      models: comboModelList(models, t("MODELS.COMPARE.FROM")),
    });
  }
  const ctx = (m: PricingCatalogModel) =>
    formatTokenCount(
      m.metadata?.contextWindow ?? m.metadata?.maxInputTokens,
      locale,
    );
  return t("MODELS.COMPARE.META.DESCRIPTION_PAIR", {
    a: compareName(a),
    b: compareName(b),
    aIn: formatPrice(pa.input),
    bIn: formatPrice(pb.input),
    aOut: formatPrice(pa.output),
    bOut: formatPrice(pb.output),
    aCtx: ctx(a),
    bCtx: ctx(b),
  });
}

export async function generateMetadata(props: {
  params: Promise<{ locale: string; slugs?: string[] }>;
}) {
  const params = await props.params;
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const resolved = await getComparePairData(params.slugs ?? []).catch(() =>
    emptyComparePairData(),
  );
  if (resolved.missing) return notFoundMetadata();
  const models = resolved.models;

  if (models.length === 0) {
    return getPageMetadata({
      locale,
      href: "/compare",
      title: t("MODELS.COMPARE.META.TITLE", APP_VALUES),
      description: t("MODELS.COMPARE.META.DESCRIPTION", APP_VALUES),
      keywords: t("MODELS.COMPARE.META.KEYWORDS"),
      ogImage: ogBadge("sponsor", locale),
    });
  }

  // The combo key carries no brand; fitTitle appends it when it fits.
  const title = t("MODELS.COMPARE.META.TITLE_COMBO", {
    models: comboTitle(models),
  });
  const sortedSlugs = models.map((m) => modelSlug(m.model_name)).sort();
  // Any combination of models resolves, so only the curated pairs are indexed,
  // and only in the locales where model pages themselves are indexed.
  const curated = COMPARE_PAIRS.some(
    (pair) =>
      pair
        .map((name) => modelSlug(name))
        .sort()
        .join("|") === sortedSlugs.join("|"),
  );
  return getPageMetadata({
    locale,
    href: {
      pathname: "/compare/[...slugs]",
      params: { slugs: models.map((m) => modelSlug(m.model_name)) },
    },
    canonicalHref: {
      pathname: "/compare/[...slugs]",
      params: { slugs: sortedSlugs },
    },
    title,
    description: pairDescription(t, locale, models),
    keywords: t("MODELS.COMPARE.META.KEYWORDS"),
    locales: MODEL_PAGE_LOCALES,
    robots: curated && MODEL_PAGE_LOCALES.some((l) => l === locale),
    ogImage: ogBadge("compare", locale, {
      models: models.slice(0, 2).map((m) => m.model_name),
    }),
  });
}

export default async function Page(props: {
  params: Promise<{ locale: string; slugs?: string[] }>;
}) {
  const params = await props.params;
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const data = await getComparePairData(params.slugs ?? []).catch(() =>
    emptyComparePairData(),
  );
  if (data.missing) notFound();
  const models = data.models;
  // Catalog fetch failed, so there is nothing to compare against.
  if (models.length === 0) return <CompareLanding presets={[]} pairs={[]} />;

  const combo = comboTitle(models);
  const crumbs = [
    { name: t("NAV.HOME"), url: localeUrl(locale, "/") },
    { name: t("MODELS.COMPARE.TITLE"), url: localeUrl(locale, "/compare") },
    {
      name: combo,
      url: localeUrl(locale, compareHref(models.map((m) => m.model_name))),
    },
  ];

  return (
    <>
      <JsonLd
        id="compare-breadcrumb"
        data={buildBreadcrumbListSchema(crumbs)}
      />
      <div className="mx-auto max-w-6xl px-6 pt-24 pb-16">
        <CompareBreadcrumb combo={combo} />
        <h1 className="mb-2 text-2xl font-semibold tracking-tight">{combo}</h1>
        <p className="text-muted-foreground mb-6 max-w-3xl text-sm">
          {pairDescription(t, locale, models)}
        </p>
        <h2 className="mb-3 text-lg font-semibold tracking-tight">
          {t("MODELS.COMPARE.SUMMARY.TABLE_HEADING")}
        </h2>
        <ComparePairControls
          models={models}
          ranks={data.ranks}
          perfs={data.perfs}
          providers={data.providers}
        />
        <CompareSummary locale={locale} data={data} />
      </div>
    </>
  );
}
