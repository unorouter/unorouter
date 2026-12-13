import { env } from "@/lib/config/env";
import { getRankings, getTopUpInfo, type PricingCatalogData } from "@/openapi";
import { sortModels } from "@/lib/api/model-sort";
import { queryKeys } from "@/lib/react-query/keys";
import { hasRealVendor, modelMatchesSlug, unwrap } from "@/lib/utils/base";
import { fetchPerfSummary } from "@/server/models/perf-metrics/perf-metrics.service";
import {
  getCatalog,
  getModelByName,
  getSubscriptionPlansSummary,
} from "@/server/models/pricing/pricing.service";
import { dehydrate, QueryClient } from "@tanstack/react-query";

export async function getCachedFreeChatModels(limit?: number) {
  const catalog = await getCatalog();
  const free = catalog.models
    .filter((m) => m.is_free && m.chat)
    .sort((a, b) => {
      const diff = b.release_ts - a.release_ts;
      return diff !== 0 ? diff : a.model_name.localeCompare(b.model_name);
    })
    .map((m) => ({ name: m.model_name, vendor: m.vendor || m.model_name }));
  return limit == null ? free : free.slice(0, limit);
}

// Only the full catalog carries metadata; models without a known window are left out.
export async function getModelTokenLimits(names: string[]) {
  const catalog = await getCatalog(true);
  const limits = new Map<string, { context: number; output?: number }>();
  for (const m of catalog.models) {
    const context = m.metadata?.contextWindow;
    if (!names.includes(m.model_name) || !context) continue;
    limits.set(m.model_name, {
      context,
      output: m.metadata?.maxOutputTokens,
    });
  }
  return limits;
}

export function getPlansData() {
  return Promise.all([
    getSubscriptionPlansSummary(),
    getTopUpInfo().then((res) => unwrap(res).data),
  ]);
}

async function fetchRankings(period: string) {
  const res = await getRankings({ period });
  return unwrap(res).data;
}

// Rankings come from usage logs, which still name models the catalog retired.
async function catalogNames() {
  const catalog = await getCatalog().catch(() => null);
  return new Set(catalog?.models.map((m) => m.model_name));
}

export async function getRankingsPageData(period: string) {
  const qc = new QueryClient();
  const [data, live] = await Promise.all([
    fetchRankings(period),
    catalogNames(),
  ]);
  qc.setQueryData(queryKeys.rankings(period), data);
  return {
    dehydrated: dehydrate(qc),
    topModels: data.models.filter((m) => live.has(m.model_name)).slice(0, 10),
  };
}

// Top weekly paid models with a vendor page, for internal links from content.
export async function getTrendingModels(limit: number) {
  const [data, live] = await Promise.all([
    fetchRankings("week").catch(() => null),
    catalogNames(),
  ]);
  return (data?.models ?? [])
    .filter(
      (m) =>
        !m.model_name.endsWith(":free") &&
        hasRealVendor(m.vendor) &&
        live.has(m.model_name),
    )
    .slice(0, limit);
}

async function seedCatalogClient() {
  const qc = new QueryClient();
  const [browse, rankings, perf] = await Promise.all([
    getCatalog(true),
    fetchRankings("week").catch(() => null),
    fetchPerfSummary(24).catch(() => null),
  ]);
  qc.setQueryData(queryKeys.pricingBrowse(), browse);
  qc.setQueryData(queryKeys.rankings("week"), rankings);
  qc.setQueryData(queryKeys.perfMetricsSummary(24), perf);
  return { qc, browse };
}

// Only the first screen of the table ships in the HTML. Dehydrating the whole
// catalog plus rankings and perf put about 680 KB of JSON into every response,
// so the browser fetches the rest after hydration.
const FIRST_SCREEN_ROWS = 40;

export async function getModelsPageData() {
  // The browse grid keeps the routable catalog, but the vendor links come from
  // the offline-inclusive one: a vendor whose every lane is down still has a
  // page, and dropping it leaves its model pages with no inbound link at all.
  const [browse, everyVendor] = await Promise.all([
    getCatalog(true),
    getCatalog(false, true).catch(() => null),
  ]);
  const firstScreen: PricingCatalogData = {
    counts: browse.counts,
    vendors: browse.vendors,
    supported_endpoint: null,
    models: sortModels(browse.models, (m) => m, ["newest"], new Map()).slice(
      0,
      FIRST_SCREEN_ROWS,
    ),
  };
  return {
    firstScreen,
    topModels: browse.models
      .filter((m) => m.type === "text")
      .slice(0, 24)
      .map((m) => ({
        name: m.model_name,
        vendorName: m.vendor,
        description: m.description ?? null,
      })),
    vendorNames: [
      ...new Set((everyVendor?.models ?? browse.models).map((m) => m.vendor)),
    ].sort((a, b) => a.localeCompare(b)),
  };
}

export async function getCompareLandingData() {
  const seeded = await seedCatalogClient();
  return { dehydrated: dehydrate(seeded.qc) };
}

// Never dehydrate the full catalog here, it was 600 KB of every pair page.
export async function getComparePairData(slugs: readonly string[]) {
  const [catalog, rankings, perf] = await Promise.all([
    getCatalog(true),
    fetchRankings("week").catch(() => null),
    fetchPerfSummary(24).catch(() => null),
  ]);
  const models = slugs.flatMap((slug) => {
    const found = catalog.models.find((m) =>
      modelMatchesSlug(m.model_name, slug),
    );
    return found ? [found] : [];
  });
  const names = new Set(models.map((m) => m.model_name));
  const details = await Promise.all(
    models.map((m) => getModelByName(m.model_name)),
  );
  return {
    models,
    catalog: catalog.models,
    missing: catalog.models.length > 0 && models.length < slugs.length,
    ranks: (rankings?.models ?? [])
      .filter((r) => names.has(r.model_name))
      .map((r) => ({ model_name: r.model_name, total_tokens: r.total_tokens })),
    perfs: (perf?.models ?? [])
      .filter((p) => names.has(p.model_name))
      .map((p) => ({
        model_name: p.model_name,
        avg_latency_ms: p.avg_latency_ms,
        avg_tps: p.avg_tps,
      })),
    providers: models.map((m, i) => ({
      model_name: m.model_name,
      count: details[i]?.enable_groups.length ?? 0,
    })),
  };
}

export type ComparePairData = Awaited<ReturnType<typeof getComparePairData>>;

export function emptyComparePairData(): ComparePairData {
  return {
    models: [],
    catalog: [],
    missing: false,
    ranks: [],
    perfs: [],
    providers: [],
  };
}

// Must NOT be cached, or a momentary upstream 5xx sticks (~200 RSC errors/day).
export function emptyPageData() {
  return {
    dehydrated: dehydrate(new QueryClient()),
    firstScreen: null,
    topModels: [],
    models: [],
    missing: false,
    vendorNames: [],
  };
}

export const getDocsApiKey = async (placeholder = "YOUR_API_KEY") => {
  const data = await getCatalog();
  const models = data.models.map((m) => ({
    name: m.model_name,
    vendor: m.vendor,
    type: m.type,
    outputPrice: m.is_fixed_price ? m.fixed_price : m.output_price,
  }));

  const modelFor = (vendor: string) =>
    models.find((m) => m.vendor?.toLowerCase() === vendor.toLowerCase())
      ?.name ??
    models[0]?.name ??
    "model-name";
  const anthropicModel = modelFor("Anthropic");

  const topTextModel = models
    .filter((m) => m.type === "text" && typeof m.outputPrice === "number")
    .reduce<(typeof models)[number] | null>(
      (best, m) =>
        !best || (m.outputPrice ?? 0) > (best.outputPrice ?? 0) ? m : best,
      null,
    );

  return {
    apiUrl: env.apiUrl,
    placeholder,
    anthropicModel,
    topTextModel: topTextModel?.name ?? models[0]?.name ?? "model-name",
  };
};
