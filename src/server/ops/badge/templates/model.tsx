/** @jsxImportSource ogwrap */
import type { PricingCatalogModel } from "@/openapi";
import type { OgNode, Sized } from "ogwrap";
import { IconCell } from "../elements/feature-badge";
import { Brand } from "../elements/primitives";
import { FONT_MONO, FONT_SANS } from "../elements/typography";
import { t } from "../lib/assets";
import { GlowFrame } from "../elements/glow";
import { THEME_COLORS } from "../lib/theme";
import type { Locale } from "next-intl";
import { getVendorColorIcon, prepIconSvg } from "../lib/utils";

const W = 1200;
const H = 630;
const PAD = 64;

function fmtPrice(p: number): string {
  if (p === 0) return "$0";
  if (p < 0.01) return `$${p.toFixed(4)}`;
  return `$${p.toFixed(2)}`;
}

function fmtContext(tokens: number): string {
  if (tokens >= 1_000_000) return `${Math.round(tokens / 1_000_000)}M`;
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}K`;
  return String(tokens);
}

function ModelStat(props: {
  value: string;
  label: string;
  valueColor?: string;
  valueFont?: number;
  labelFont?: number;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span
        style={{
          direction: "ltr",
          fontFamily: FONT_MONO,
          fontSize: props.valueFont ?? 40,
          fontWeight: 700,
          color: props.valueColor ?? "#ffffff",
        }}
      >
        {props.value}
      </span>
      <span
        style={{
          fontFamily: FONT_SANS,
          fontSize: props.labelFont ?? 20,
          color: "#9aa0a6",
        }}
      >
        {props.label}
      </span>
    </div>
  );
}

export function PriceStats(props: {
  locale: Locale;
  model: PricingCatalogModel;
  gap: number;
  valueFont?: number;
  labelFont?: number;
}) {
  const model = props.model;
  return (
    <div style={{ display: "flex", gap: props.gap }}>
      <ModelStat
        value={fmtPrice(
          model.is_fixed_price ? model.fixed_price : model.input_price,
        )}
        label={t(
          props.locale,
          model.is_fixed_price ? "BADGE.MODEL" : "BADGE.INPUT",
        )}
        valueFont={props.valueFont}
        labelFont={props.labelFont}
      />
      {!model.is_fixed_price && (
        <ModelStat
          value={fmtPrice(model.output_price)}
          label={t(props.locale, "BADGE.OUTPUT")}
          valueFont={props.valueFont}
          labelFont={props.labelFont}
        />
      )}
    </div>
  );
}

export function renderOgFrame(opts: {
  focus: number;
  justifyBetween?: boolean;
  children: OgNode;
}): Sized {
  return {
    size: { width: W, height: H },
    element: (
      <GlowFrame
        width={W}
        height={H}
        focus={opts.focus}
        intensity={0.7}
        layout="grid"
        style={{
          padding: `${PAD}px ${PAD}px ${Math.round(PAD * 0.75)}px`,
          justifyContent: opts.justifyBetween ? "space-between" : "flex-start",
        }}
      >
        <Brand c={THEME_COLORS.dark} logoSize={64} fontSize={40} />
        {opts.children}
      </GlowFrame>
    ),
  };
}

export function generateModel(
  locale: Locale,
  model: PricingCatalogModel | null,
  requested: string,
): Sized {
  const name = model?.model_name ?? requested;
  const vendorSvg = model ? getVendorColorIcon(model.vendor) : null;
  const contextWindow = model?.metadata?.contextWindow;

  const stats = model ? (
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        width: W - PAD * 2,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {model.is_free ? (
          <ModelStat
            value={t(locale, "BADGE.FREE").toUpperCase()}
            label={t(locale, "BADGE.PRICES_NOTE")}
            valueColor="#46d36a"
          />
        ) : (
          <PriceStats locale={locale} model={model} gap={64} />
        )}
        {!model.is_free && (
          <span
            style={{ fontFamily: FONT_SANS, fontSize: 18, color: "#9aa0a6" }}
          >
            {t(locale, "BADGE.PRICES_NOTE")}
          </span>
        )}
      </div>
      {contextWindow && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 6,
          }}
        >
          <span
            style={{
              direction: "ltr",
              fontFamily: FONT_MONO,
              fontSize: 40,
              fontWeight: 700,
              color: "#ffffff",
            }}
          >
            {fmtContext(contextWindow)}
          </span>
          <span
            style={{ fontFamily: FONT_SANS, fontSize: 20, color: "#9aa0a6" }}
          >
            {t(locale, "BADGE.CONTEXT")}
          </span>
        </div>
      )}
    </div>
  ) : null;

  return renderOgFrame({
    focus: 60,
    justifyBetween: true,
    children: [
      <div
        key="head"
        style={{ display: "flex", alignItems: "center", gap: 40 }}
      >
        {vendorSvg && (
          <IconCell svg={prepIconSvg(vendorSvg)} cell={168} iconSize={96} />
        )}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            maxWidth: W - PAD * 2 - 220,
          }}
        >
          <span
            style={{
              fontFamily: FONT_SANS,
              fontSize: name.length > 28 ? 44 : 60,
              fontWeight: 700,
              color: "#ffffff",
            }}
          >
            {name}
          </span>
          {model && (
            <span
              style={{
                fontFamily: FONT_SANS,
                fontSize: 28,
                color: "#9aa0a6",
              }}
            >
              {model.vendor}
            </span>
          )}
        </div>
      </div>,
      stats,
    ],
  });
}
