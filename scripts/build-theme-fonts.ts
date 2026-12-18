#!/usr/bin/env bun
import { FONT_OPTIONS, THEME_FONT_DIR } from "@/lib/theme/fonts";
import { log } from "console";
import { createHash } from "crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { fetchCSSFromGoogleFonts } from "next/dist/compiled/@next/font/dist/google/fetch-css-from-google-fonts";
import { fetchFontFile } from "next/dist/compiled/@next/font/dist/google/fetch-font-file";
import { findFontFilesInCss } from "next/dist/compiled/@next/font/dist/google/find-font-files-in-css";
import { getFontAxes } from "next/dist/compiled/@next/font/dist/google/get-font-axes";
import { getGoogleFontsUrl } from "next/dist/compiled/@next/font/dist/google/get-google-fonts-url";
import { validateGoogleFontFunctionCall } from "next/dist/compiled/@next/font/dist/google/validate-google-font-function-call";
import { join, resolve } from "path";

// Self-hosts the optional theme fonts the way next/font/google would, one
// stylesheet per font, so none of them sits in the render blocking global CSS.
// Downloads are cached in .next/cache, which the Docker build mounts.

const root = resolve(import.meta.dirname, "..");
const outDir = join(root, "public", THEME_FONT_DIR);
const cacheDir = join(root, ".next/cache/theme-fonts");

const sha = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex").slice(0, 16);

async function cached(key: string, load: () => Promise<Buffer>) {
  const file = join(cacheDir, key);
  if (existsSync(file)) return readFileSync(file);
  const data = await load();
  writeFileSync(file, data);
  return data;
}

async function buildFont(opt: (typeof FONT_OPTIONS)[number]) {
  const call = validateGoogleFontFunctionCall(opt.family.replace(/ /g, "_"), {
    weight: opt.weight,
    subsets: ["latin"],
    // A theme font is chosen on purpose, so it swaps in however late it arrives.
    display: "swap",
  });
  const axes = getFontAxes(
    call.fontFamily,
    call.weights,
    call.styles,
    call.selectedVariableAxes,
  );
  const url = getGoogleFontsUrl(call.fontFamily, axes, call.display);
  let css = (
    await cached(`${sha(url)}.css`, async () =>
      Buffer.from(await fetchCSSFromGoogleFonts(url, call.fontFamily, false)),
    )
  ).toString("utf8");
  for (const file of findFontFilesInCss(css)) {
    const data = await cached(
      `${sha(file.googleFontFileUrl)}.${file.ext}`,
      () => fetchFontFile(file.googleFontFileUrl, false),
    );
    const name = `${sha(data)}.${file.ext}`;
    writeFileSync(join(outDir, name), data);
    css = css.replaceAll(file.googleFontFileUrl, `${THEME_FONT_DIR}/${name}`);
  }
  writeFileSync(join(outDir, `${opt.id}.css`), css);
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
mkdirSync(cacheDir, { recursive: true });

const queue = [...FONT_OPTIONS];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let opt = queue.shift(); opt; opt = queue.shift())
      await buildFont(opt);
  }),
);
log(`build-theme-fonts: ${FONT_OPTIONS.length} fonts in ${outDir}`);
