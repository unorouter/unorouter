import { Link } from "@/i18n/navigation";
import type { ComparePairData } from "@/lib/api/page-data";
import { APP_VALUES } from "@/lib/config/constants";
import { modelHref } from "@/lib/utils/base";
import {
  formatLatency,
  formatPct,
  formatPrice,
  formatTokenCount,
  formatTokens,
} from "@/lib/utils/format/number";
import type { PricingCatalogModel } from "@/openapi";
import type { Locale, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { COMPARE_PAIRS, compareHref } from "./compare-pairs";
import { compareName } from "./compare-text";

type Translator = ReturnType<typeof useTranslations<never>>;

const CAPABILITIES = [
  ["MODELS.CAPABILITY.REASONING", "isReasoning"],
  ["MODELS.CAPABILITY.TOOLS", "supportsTools"],
  ["MODELS.CAPABILITY.VISION", "supportsVision"],
  ["MODELS.CAPABILITY.AUDIO_IN", "supportsAudio"],
  ["MODELS.CAPABILITY.WEB_SEARCH", "supportsWebSearch"],
  ["MODELS.CAPABILITY.CACHE", "supportsCache"],
] as const;

const contextOf = (m: PricingCatalogModel) =>
  m.metadata?.contextWindow ?? m.metadata?.maxInputTokens ?? 0;

// Per call prices cannot be weighed against per token ones.
export const tokenPrices = (m: PricingCatalogModel) =>
  !m.is_fixed_price && m.input_price > 0 && m.output_price > 0
    ? { input: m.input_price, output: m.output_price }
    : null;

function priceSentence(
  t: Translator,
  locale: string,
  a: PricingCatalogModel,
  b: PricingCatalogModel,
): string | null {
  const pa = tokenPrices(a);
  const pb = tokenPrices(b);
  if (!pa || !pb) return null;
  if (pa.input === pb.input && pa.output === pb.output) {
    return t("MODELS.COMPARE.SUMMARY.PRICE_SAME", {
      in: formatPrice(pa.input),
      out: formatPrice(pa.output),
    });
  }
  const aWinsIn = pa.input <= pb.input;
  const aWinsOut = pa.output <= pb.output;
  if (aWinsIn !== aWinsOut) {
    const inWin = aWinsIn ? a : b;
    const outWin = aWinsOut ? a : b;
    return t("MODELS.COMPARE.SUMMARY.PRICE_SPLIT", {
      inWinner: compareName(inWin),
      inLow: formatPrice(Math.min(pa.input, pb.input)),
      inHigh: formatPrice(Math.max(pa.input, pb.input)),
      outWinner: compareName(outWin),
      outLow: formatPrice(Math.min(pa.output, pb.output)),
      outHigh: formatPrice(Math.max(pa.output, pb.output)),
    });
  }
  const cheap = aWinsIn ? { m: a, p: pa } : { m: b, p: pb };
  const dear = aWinsIn ? { m: b, p: pb } : { m: a, p: pa };
  const blend = (p: { input: number; output: number }) =>
    (3 * p.input + p.output) / 4;
  return t("MODELS.COMPARE.SUMMARY.PRICE_CHEAPER", {
    cheaper: compareName(cheap.m),
    cIn: formatPrice(cheap.p.input),
    cOut: formatPrice(cheap.p.output),
    pricier: compareName(dear.m),
    pIn: formatPrice(dear.p.input),
    pOut: formatPrice(dear.p.output),
    ratio: ratioText(blend(dear.p) / blend(cheap.p), locale),
  });
}

function ratioText(ratio: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
    ratio,
  );
}

function capabilitySentences(
  t: Translator,
  locale: string,
  a: PricingCatalogModel,
  b: PricingCatalogModel,
): string[] {
  const has = (m: PricingCatalogModel, key: (typeof CAPABILITIES)[number][1]) =>
    m.metadata?.[key] === true;
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const pick = (test: (cap: (typeof CAPABILITIES)[number]) => boolean) =>
    CAPABILITIES.filter(test).map((cap) => t(cap[0]));
  const both = pick((cap) => has(a, cap[1]) && has(b, cap[1]));
  const onlyA = pick((cap) => has(a, cap[1]) && !has(b, cap[1]));
  const onlyB = pick((cap) => has(b, cap[1]) && !has(a, cap[1]));
  const out: string[] = [];
  if (both.length > 0) {
    out.push(
      t("MODELS.COMPARE.SUMMARY.CAPS_BOTH", { features: list.format(both) }),
    );
  }
  if (onlyA.length > 0) {
    out.push(
      t("MODELS.COMPARE.SUMMARY.CAPS_ONLY", {
        name: compareName(a),
        features: list.format(onlyA),
      }),
    );
  }
  if (onlyB.length > 0) {
    out.push(
      t("MODELS.COMPARE.SUMMARY.CAPS_ONLY", {
        name: compareName(b),
        features: list.format(onlyB),
      }),
    );
  }
  return out;
}

export function pairSentences(
  t: Translator,
  locale: string,
  data: ComparePairData,
): string[][] {
  const a = data.models[0];
  const b = data.models[1];
  if (!a || !b) return [];
  const aName = compareName(a);
  const bName = compareName(b);

  const pricing: string[] = [];
  const price = priceSentence(t, locale, a, b);
  if (price) pricing.push(price);
  for (const m of [a, b]) {
    if (m.is_free) {
      pricing.push(
        t("MODELS.COMPARE.SUMMARY.FREE", {
          ...APP_VALUES,
          name: compareName(m),
        }),
      );
    }
  }

  const specs: string[] = [];
  const ca = contextOf(a);
  const cb = contextOf(b);
  if (ca > 0 && cb > 0) {
    if (ca === cb) {
      specs.push(
        t("MODELS.COMPARE.SUMMARY.CONTEXT_SAME", {
          ctx: formatTokenCount(ca, locale),
        }),
      );
    } else {
      const big = ca > cb ? a : b;
      const small = ca > cb ? b : a;
      specs.push(
        t("MODELS.COMPARE.SUMMARY.CONTEXT_BIGGER", {
          bigger: compareName(big),
          bigCtx: formatTokenCount(Math.max(ca, cb), locale),
          smaller: compareName(small),
          smallCtx: formatTokenCount(Math.min(ca, cb), locale),
          ratio: ratioText(Math.max(ca, cb) / Math.min(ca, cb), locale),
        }),
      );
    }
  }
  const oa = a.metadata?.maxOutputTokens ?? 0;
  const ob = b.metadata?.maxOutputTokens ?? 0;
  if (oa > 0 && ob > 0 && oa !== ob) {
    specs.push(
      t("MODELS.COMPARE.SUMMARY.MAX_OUTPUT", {
        a: aName,
        aOut: formatTokenCount(oa, locale),
        b: bName,
        bOut: formatTokenCount(ob, locale),
      }),
    );
  }
  specs.push(...capabilitySentences(t, locale, a, b));

  const live: string[] = [];
  const perf = new Map(data.perfs.map((p) => [p.model_name, p]));
  const la = perf.get(a.model_name)?.avg_latency_ms ?? 0;
  const lb = perf.get(b.model_name)?.avg_latency_ms ?? 0;
  if (la > 0 && lb > 0 && la !== lb) {
    live.push(
      t("MODELS.COMPARE.SUMMARY.LATENCY", {
        ...APP_VALUES,
        faster: la < lb ? aName : bName,
        fastMs: formatLatency(Math.min(la, lb), 1),
        slower: la < lb ? bName : aName,
        slowMs: formatLatency(Math.max(la, lb), 1),
      }),
    );
  }
  if (typeof a.uptime_24h === "number" && typeof b.uptime_24h === "number") {
    live.push(
      t("MODELS.COMPARE.SUMMARY.UPTIME", {
        a: aName,
        aUp: formatPct(a.uptime_24h, 1),
        b: bName,
        bUp: formatPct(b.uptime_24h, 1),
      }),
    );
  }
  const providers = new Map(data.providers.map((p) => [p.model_name, p.count]));
  const pa = providers.get(a.model_name) ?? 0;
  const pb = providers.get(b.model_name) ?? 0;
  if (pa > 0 && pb > 0) {
    live.push(
      t("MODELS.COMPARE.SUMMARY.PROVIDERS", {
        ...APP_VALUES,
        a: aName,
        aCount: pa,
        b: bName,
        bCount: pb,
      }),
    );
  }
  const ranks = new Map(data.ranks.map((r) => [r.model_name, r.total_tokens]));
  const ta = ranks.get(a.model_name) ?? 0;
  const tb = ranks.get(b.model_name) ?? 0;
  if (ta > 0 && tb > 0) {
    live.push(
      t("MODELS.COMPARE.SUMMARY.USAGE", {
        ...APP_VALUES,
        a: aName,
        aTok: formatTokens(ta, locale),
        b: bName,
        bTok: formatTokens(tb, locale),
      }),
    );
  }

  return [pricing, specs, live].filter((group) => group.length > 0);
}

export function relatedPairs(data: ComparePairData, limit = 5) {
  const byName = new Map(data.catalog.map((m) => [m.model_name, m]));
  const current = new Set(data.models.map((m) => m.model_name));
  return COMPARE_PAIRS.filter(
    (pair) =>
      pair.some((name) => current.has(name)) &&
      !pair.every((name) => current.has(name)),
  )
    .flatMap((pair) => {
      const x = byName.get(pair[0]);
      const y = byName.get(pair[1]);
      return x && y ? [{ x, y }] : [];
    })
    .slice(0, limit);
}

export async function CompareSummary(props: {
  locale: Locale;
  data: ComparePairData;
}) {
  const t = await getTranslations({ locale: props.locale });
  const models = props.data.models;
  const groups = pairSentences(t, props.locale, props.data);
  const related = relatedPairs(props.data);
  const sentenceGap = /^(ja|zh)/.test(props.locale) ? "" : " ";

  return (
    <div className="mt-10 flex flex-col gap-10">
      {groups.length > 0 && models.length === 2 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold tracking-tight">
            {t("MODELS.COMPARE.SUMMARY.HEADING", {
              a: compareName(models[0]),
              b: compareName(models[1]),
            })}
          </h2>
          <div className="flex max-w-3xl flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
            {groups.map((group) => (
              <p key={group[0]}>{group.join(sentenceGap)}</p>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-tight">
          {t("MODELS.COMPARE.SUMMARY.DETAILS_HEADING")}
        </h2>
        <ul className="flex flex-col gap-2 text-sm">
          {models.map((m) => (
            <li key={m.model_name}>
              <Link
                href={modelHref(m.model_name, m.vendor)}
                prefetch={false}
                className="text-primary underline-offset-4 hover:text-foreground hover:underline"
              >
                {t("MODELS.COMPARE.SUMMARY.DETAILS_LINK", {
                  name: compareName(m),
                })}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {related.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold tracking-tight">
            {t("MODELS.COMPARE.SUMMARY.MORE_HEADING")}
          </h2>
          <ul className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {related.map((pair) => (
              <li key={`${pair.x.model_name}|${pair.y.model_name}`}>
                <Link
                  href={compareHref([pair.x.model_name, pair.y.model_name])}
                  prefetch={false}
                  className="block rounded-lg border border-border px-3 py-2 transition-colors hover:border-primary/50"
                >
                  {`${compareName(pair.x)} vs ${compareName(pair.y)}`}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
