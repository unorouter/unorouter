/** @jsxImportSource ogwrap */
import type { PricingCatalogModel } from "@/openapi";
import type { Sized } from "ogwrap";
import { IconCell } from "../elements/feature-badge";
import { FONT_MONO, FONT_SANS } from "../elements/typography";
import { t } from "../lib/assets";
import type { Locale } from "next-intl";
import { getVendorColorIcon, prepIconSvg } from "../lib/utils";
import { PriceStats, renderOgFrame } from "./model";

const W = 1200;
const PAD = 64;

function CompareSide(props: {
  locale: Locale;
  model: PricingCatalogModel | null;
  requested: string;
}) {
  const model = props.model;
  const name = model?.model_name ?? props.requested;
  const vendorSvg = model ? getVendorColorIcon(model.vendor) : null;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 24,
        width: (W - PAD * 2 - 160) / 2,
      }}
    >
      {vendorSvg && (
        <IconCell svg={prepIconSvg(vendorSvg)} cell={132} iconSize={76} />
      )}
      <span
        style={{
          fontFamily: FONT_SANS,
          fontSize: name.length > 24 ? 30 : 38,
          fontWeight: 700,
          color: "#ffffff",
          textAlign: "center",
        }}
      >
        {name}
      </span>
      {model &&
        (model.is_free ? (
          <span
            style={{
              direction: "ltr",
              fontFamily: FONT_MONO,
              fontSize: 30,
              fontWeight: 700,
              color: "#46d36a",
            }}
          >
            {t(props.locale, "BADGE.FREE").toUpperCase()}
          </span>
        ) : (
          <PriceStats
            locale={props.locale}
            model={model}
            gap={40}
            valueFont={30}
            labelFont={17}
          />
        ))}
    </div>
  );
}

export function generateCompare(
  locale: Locale,
  pair: { model: PricingCatalogModel | null; requested: string }[],
): Sized {
  return renderOgFrame({
    focus: 50,
    children: (
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <CompareSide
          locale={locale}
          model={pair[0]?.model ?? null}
          requested={pair[0]?.requested ?? ""}
        />
        <span
          style={{
            direction: "ltr",
            fontFamily: FONT_MONO,
            fontSize: 52,
            fontWeight: 700,
            color: "#9aa0a6",
          }}
        >
          VS
        </span>
        <CompareSide
          locale={locale}
          model={pair[1]?.model ?? null}
          requested={pair[1]?.requested ?? ""}
        />
      </div>
    ),
  });
}
