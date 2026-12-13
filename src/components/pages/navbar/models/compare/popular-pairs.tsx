"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { compareHref } from "./compare-pairs";
import type { CompareCardModel } from "./compare-presets";

export function PopularPairs(props: {
  pairs: [CompareCardModel, CompareCardModel][];
}) {
  const t = useTranslations();
  if (props.pairs.length === 0) return null;

  return (
    <div className="mt-10">
      <h2 className="mb-4 text-sm font-semibold tracking-tight">
        {t("MODELS.COMPARE.POPULAR")}
      </h2>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {props.pairs.map((pair) => (
          <Link
            key={`${pair[0].name}-${pair[1].name}`}
            href={compareHref([pair[0].name, pair[1].name])}
            className="border-border hover:border-primary/50 flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors"
          >
            <span className="bg-muted flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
              <VendorIcon vendor={pair[0].vendor} size={14} />
            </span>
            <span className="truncate font-mono text-xs">{pair[0].name}</span>
            <span className="text-muted-foreground shrink-0">vs</span>
            <span className="truncate font-mono text-xs">{pair[1].name}</span>
            <span className="bg-muted flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
              <VendorIcon vendor={pair[1].vendor} size={14} />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
