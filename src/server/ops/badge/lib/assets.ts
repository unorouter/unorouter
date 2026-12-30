import { LOCALES } from "@/lib/config/constants";
import { readFileSync } from "fs";
import type { Locale } from "next-intl";
import { join } from "path";
import { createTranslator } from "use-intl/core";

const logoSvg = readFileSync(
  join(process.cwd(), "public", "images", "logo", "logo.svg"),
  "utf-8",
);

export const logoDataUri = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString("base64")}`;

const translatorCache = new Map<Locale, ReturnType<typeof createTranslator>>();

function getTranslator(locale: Locale) {
  const cached = translatorCache.get(locale);
  if (cached) return cached;

  const path = join(process.cwd(), "public", "i18n", `${locale}.json`);
  const messages = JSON.parse(readFileSync(path, "utf-8"));
  const translator = createTranslator({ locale, messages });
  translatorCache.set(locale, translator);
  return translator;
}

export function t(locale: Locale, key: string): string {
  const translator = getTranslator(locale);
  try {
    return translator(key);
  } catch {
    if (locale !== LOCALES[0]) {
      const en = getTranslator(LOCALES[0]);
      return en(key);
    }
    return key;
  }
}
