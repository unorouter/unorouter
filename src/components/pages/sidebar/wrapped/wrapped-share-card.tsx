"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatTokens } from "@/lib/utils/format/number";
import type { Wrapped } from "@/openapi";
import { useLocale, useTranslations } from "next-intl";
import { PERSONA_ICONS, pickPersona } from "./wrapped-persona";

const CARD_W = 1080;
const CARD_H = 1350;

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  size: number,
  weight: number,
) {
  let px = size;
  ctx.font = `${weight} ${px}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > maxWidth && px > 24) {
    px -= 4;
    ctx.font = `${weight} ${px}px system-ui, sans-serif`;
  }
}

export function WrappedShareCard(props: { data: Wrapped; year: number }) {
  const t = useTranslations();
  const locale = useLocale();
  const data = props.data;
  const top = data.top_models?.[0];
  const persona = pickPersona(data);
  const percent =
    data.top_percent < 1
      ? data.top_percent.toFixed(1)
      : String(Math.ceil(data.top_percent));

  const rows = [
    {
      label: t("WRAPPED.REQUESTS_LABEL"),
      value: data.requests.toLocaleString(locale),
    },
    {
      label: t("WRAPPED.TOKENS_LABEL"),
      value: formatTokens(data.tokens, locale),
    },
    { label: t("WRAPPED.TOP_MODEL_LABEL"), value: top?.name ?? "" },
    {
      label: t("WRAPPED.CARD_PERSONA"),
      value: t(`WRAPPED.PERSONA_${persona}`),
    },
    {
      label: t("WRAPPED.RANK_LABEL"),
      value: t("WRAPPED.RANK_VALUE", { percent }),
    },
  ];

  const shareText = t("WRAPPED.SHARE_TEXT", {
    year: props.year,
    requests: data.requests.toLocaleString(locale),
    tokens: formatTokens(data.tokens, locale),
    model: top?.name ?? "",
    percent,
  });

  function download() {
    const canvas = document.createElement("canvas");
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    bg.addColorStop(0, "#c026d3");
    bg.addColorStop(0.5, "#6d28d9");
    bg.addColorStop(1, "#1e1b4b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "600 34px system-ui, sans-serif";
    ctx.fillText("UNOROUTER", 90, 130);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 150px system-ui, sans-serif";
    ctx.fillText(String(props.year), 84, 290);
    ctx.font = "800 64px system-ui, sans-serif";
    ctx.fillText(t("WRAPPED.CARD_TITLE"), 90, 370);

    let y = 500;
    for (const row of rows) {
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = "600 30px system-ui, sans-serif";
      ctx.fillText(row.label.toUpperCase(), 90, y);
      ctx.fillStyle = "#ffffff";
      fitText(ctx, row.value, CARD_W - 180, 76, 800);
      ctx.fillText(row.value, 90, y + 82);
      y += 160;
    }
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = "600 34px system-ui, sans-serif";
    ctx.fillText("unorouter.com", 90, CARD_H - 70);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `unorouter-wrapped-${props.year}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex aspect-[4/5] flex-col justify-between rounded-2xl bg-gradient-to-br from-fuchsia-600 via-violet-700 to-indigo-950 p-6 text-white shadow-2xl">
        <div>
          <p className="font-mono text-[10px] tracking-[0.3em] text-white/75">
            UNOROUTER
          </p>
          <p className="text-5xl font-black tracking-tighter">{props.year}</p>
          <p className="text-lg font-bold">{t("WRAPPED.CARD_TITLE")}</p>
        </div>
        <div className="flex flex-col gap-3">
          {rows.map((row) => (
            <div key={row.label} className="min-w-0">
              <p className="font-mono text-[9px] tracking-widest text-white/70 uppercase">
                {row.label}
              </p>
              <p className="truncate text-xl font-extrabold">{row.value}</p>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-white/80">unorouter.com</span>
          <Icon
            name={PERSONA_ICONS[persona]}
            className="size-5 text-white/80"
          />
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" onClick={download}>
          <Icon name="download" />
          {t("WRAPPED.DOWNLOAD")}
        </Button>
        <CopyButton text={shareText} label={t("WRAPPED.SHARE")} />
      </div>
    </div>
  );
}
