"use client";

import { useRef } from "react";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { usePricingVendorsQuery } from "@/hooks/models/pricing-hook";
import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { useNearViewport } from "@/hooks/ui/use-near-viewport";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { useTranslations } from "next-intl";

type Props = {
  className?: string;
};

// Entries repeated after the track so the loop has no gap on the widest screen.
const TAIL = 16;
const SECONDS_PER_ENTRY = 4;

export function ModelTicker(props: Props) {
  const t = useTranslations();
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref);

  return (
    <div
      className={cn(
        "border-border bg-background relative z-10 hidden border-t py-5 md:flex",
        props.className,
      )}
    >
      <div className="mx-auto flex w-full max-w-360 items-center gap-6 px-6">
        <div className="text-foreground border-border bg-secondary flex shrink-0 items-center gap-3 border px-3 py-1 font-mono text-xs font-medium tracking-widest uppercase">
          <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500" />
          <span>{t("HOME.TICKER.LIVE_INFERENCE")}</span>
        </div>

        <div ref={ref} className="relative h-4 flex-1 overflow-hidden">
          {near && <TickerTrack />}
          <div className="from-background pointer-events-none absolute inset-y-0 left-0 w-10 bg-linear-to-r to-transparent" />
          <div className="from-background pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l to-transparent" />
        </div>

        {near && <TickerTps label={t("HOME.TICKER.TPS")} />}
      </div>
    </div>
  );
}

// Its own component so the 250ms live counter does not re-render the track.
function TickerTps(props: { label: string }) {
  const tps = useLiveStats().tps;
  return (
    <div className="text-foreground/70 shrink-0 font-mono text-xs font-medium">
      <span>{props.label}</span>:{" "}
      <span className="text-foreground font-bold">{tps}</span>
    </div>
  );
}

function TickerTrack() {
  const data = usePricingVendorsQuery().data;
  const models = (data?.model_vendors ?? []).filter((m) => m.chat);

  const entry = (model: (typeof models)[number], copy: boolean) => (
    <Link
      key={`${model.model_name}-${copy}`}
      href={modelHref(model.model_name, model.vendor)}
      // every ticker entry is in the viewport, so the default prefetch
      // rendered a model page per listed model on each home view
      prefetch={false}
      tabIndex={copy ? -1 : undefined}
      className="flex shrink-0 items-center gap-3 opacity-60 transition-opacity hover:opacity-100"
    >
      <VendorIcon vendor={model.vendor} size={16} className="shrink-0" />
      <span className="text-foreground text-[11px] font-medium tracking-wide uppercase">
        {model.model_name}
      </span>
    </Link>
  );

  return (
    <div
      className="animate-marquee relative flex h-4 w-max items-center gap-6 pr-6 font-mono text-xs whitespace-nowrap"
      // the loop crosses the whole list, so a fixed duration sped up as models were added
      style={{ animationDuration: `${Math.max(models.length, 12) * SECONDS_PER_ENTRY}s` }}
    >
      {models.map((m) => entry(m, false))}
      <div
        className="absolute inset-y-0 left-full flex items-center gap-6"
        aria-hidden
        inert
      >
        {models.slice(0, TAIL).map((m) => entry(m, true))}
      </div>
    </div>
  );
}
