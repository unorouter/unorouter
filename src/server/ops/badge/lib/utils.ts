import {
  VENDOR_COLOR_SVGS,
  VENDOR_SVGS,
} from "@/server/ops/badge/lib/vendor-svgs";
import type { Dims } from "../templates/pricing";

export function formatCompact(n: number): string {
  if (n >= 1_000_000_000_000) return `${(n / 1_000_000_000_000).toFixed(1)}T`;
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

export function discount(original: number, current: number): string {
  if (original <= 0) return "";
  const pct = Math.round((1 - current / original) * 100);
  return pct > 0 ? `-${pct}%` : "";
}

export function computeSize(
  d: Dims,
  rowCount: number,
): { W: number; H: number } {
  const cols =
    d.modelWidth +
    d.iconSize +
    6 +
    d.priceWidth * 2 +
    (d.showOriginal ? d.discountWidth : 0);
  const W = cols + d.pad * 2;
  const headerH = Math.max(d.headerLogoSize, d.headerFont) + 10;
  const tableHeaderH = d.labelFont + 20;
  const footerH = d.showOriginal ? d.noteFont + 14 : 0;
  const H =
    d.pad * 2 + headerH + tableHeaderH + rowCount * d.rowHeight + footerH;
  return { W, H };
}

function vendorSvg(
  svgs: Record<string, string | undefined>,
  vendor: string,
): string | null {
  const key = vendor.toLowerCase();
  if (svgs[key]) return svgs[key];
  for (const [k, svg] of Object.entries(svgs)) {
    if (key.includes(k) && svg) return svg;
  }
  return null;
}

export function getVendorIcon(vendor: string): string | null {
  return vendorSvg(VENDOR_SVGS, vendor);
}

export function getVendorColorIcon(vendor: string): string | null {
  return vendorSvg(VENDOR_COLOR_SVGS, vendor);
}

export const POPULAR_VENDORS = [
  "openai",
  "anthropic",
  "google",
  "meta",
  "mistral",
  "deepseek",
  "xai",
  "cohere",
  "moonshot",
  "zhipu",
  "alibaba",
  "minimax",
  "bytedance",
  "flux",
  "stability",
  "kling",
  "iflow",
  "vertex",
];

const NEUTRAL_FILLS = ["#000", "#000000", "#fff", "#ffffff"];

export function prepIconSvg(svg: string): string {
  const normalized = svg.replace(
    /(fill[="':\s]+)#ffff(?![0-9a-fA-F])/gi,
    "$1#ffffff",
  );
  const hasGradient = /linearGradient|radialGradient|stop-color/i.test(
    normalized,
  );
  const fills = [
    ...normalized.matchAll(/fill="(#[0-9a-fA-F]{3,8})"/g),
    ...normalized.matchAll(/fill:\s*(#[0-9a-fA-F]{3,8})/g),
  ].map((m) => m[1].toLowerCase());
  const nonNeutralFill = fills.some((f) => !NEUTRAL_FILLS.includes(f));
  if (hasGradient || nonNeutralFill) return normalized;
  return whiten(normalized);
}

function whiten(svg: string): string {
  const recolored = svg
    .replace(/fill="currentColor"/g, `fill="#ffffff"`)
    .replace(/fill="#000(?:000)?"/gi, `fill="#ffffff"`)
    .replace(/fill:\s*currentColor/g, "fill:#ffffff")
    .replace(/fill:\s*#000(?:000)?/gi, "fill:#ffffff");
  const open = recolored.match(/<svg\b[^>]*>/);
  if (!open) return recolored;
  const tag = open[0];
  const next = /\sfill="/.test(tag)
    ? tag.replace(/\sfill="[^"]*"/, ` fill="#ffffff"`)
    : tag.replace(/<svg\b/, `<svg fill="#ffffff"`);
  return recolored.replace(tag, next);
}

export function svgDataUri(svg: string, color?: string): string {
  const source =
    color != null ? svg.replace("<svg ", `<svg fill="${color}" `) : svg;
  return `data:image/svg+xml;base64,${Buffer.from(source).toString("base64")}`;
}
