"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP_VALUES, LOCALES, affLink } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import {
  BADGE_SIZES,
  BADGE_TYPES,
  FORMATS,
  THEMES,
  buildBadgeUrl,
  type BadgeFormat,
  type BadgeSize,
  type BadgeType,
  type Theme,
} from "@/lib/validation/badge";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useState } from "react";
import ShikiHighlighter from "react-shiki";

const badgeTypeKey = (type: BadgeType) =>
  `MAIN.ENUM.${type.toUpperCase() as Uppercase<BadgeType>}` as const;

type BadgeGeneratorProps = {
  defaultType?: BadgeType;
  refCode?: string;
};

export function BadgeGenerator(props: BadgeGeneratorProps) {
  const t = useTranslations();
  const themes = useTheme();
  const [type, setType] = useState<BadgeType>(props.defaultType ?? "referral");
  const [size, setSize] = useState<BadgeSize>("md");
  const [theme, setTheme] = useState<Theme>(
    themes.resolvedTheme === "light" ? "light" : "dark",
  );
  const [prevResolvedTheme, setPrevResolvedTheme] = useState(
    themes.resolvedTheme,
  );
  if (
    prevResolvedTheme !== themes.resolvedTheme &&
    (themes.resolvedTheme === "light" || themes.resolvedTheme === "dark")
  ) {
    setPrevResolvedTheme(themes.resolvedTheme);
    setTheme(themes.resolvedTheme);
  }
  const [format, setFormat] = useState<BadgeFormat>("svg");
  const [locale, setLocale] = useState<(typeof LOCALES)[number]>(LOCALES[0]);

  const urlOpts = {
    locale,
    theme,
    size,
    format,
    ref: props.refCode,
  };
  const previewUrl = buildBadgeUrl(type, urlOpts);
  const badgeAbsoluteUrl = buildBadgeUrl(type, {
    ...urlOpts,
    origin: env.appUrl,
  });
  const linkUrl = affLink(props.refCode);
  const embedHtml = `<a href="${linkUrl}" target="_blank">\n  <img src="${badgeAbsoluteUrl}" alt="${env.appName}" />\n</a>`;
  const embedMarkdown = `[![${env.appName}](${badgeAbsoluteUrl})](${linkUrl})`;
  const embedBbcode = `[url=${linkUrl}][img]${badgeAbsoluteUrl}[/img][/url]`;
  const embedUrl = badgeAbsoluteUrl;

  const EMBED_FORMATS = [
    { key: "html", label: "HTML", code: embedHtml, lang: "html" },
    {
      key: "markdown",
      label: "Markdown",
      code: embedMarkdown,
      lang: "markdown",
    },
    { key: "bbcode", label: "BBCode", code: embedBbcode, lang: "text" },
    { key: "url", label: "URL", code: embedUrl, lang: "text" },
  ] as const;

  return (
    <div className="border border-border p-5">
      <span className="mb-1 block font-mono text-[10px] font-medium tracking-widest text-muted-foreground uppercase">
        {t("AFFILIATE.BADGE_GENERATOR.TITLE")}
      </span>
      <p className="mb-4 text-xs text-muted-foreground">
        {t("AFFILIATE.BADGE_GENERATOR.DESCRIPTION", APP_VALUES)}
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("AFFILIATE.BADGE_GENERATOR.TYPE")}
          </span>
          <Select
            value={type}
            onValueChange={(v) => {
              const next = BADGE_TYPES.find((bt) => bt === v);
              if (next) setType(next);
            }}
          >
            <SelectTrigger size="sm" className="w-32">
              <SelectValue>{t(badgeTypeKey(type))}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {BADGE_TYPES.map((bt) => (
                <SelectItem key={bt} value={bt}>
                  {t(badgeTypeKey(bt))}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("AFFILIATE.BADGE_GENERATOR.SIZE")}
          </span>
          <div data-slot="button-group" className="flex">
            {BADGE_SIZES.map((s) => (
              <Button
                key={s}
                size="xs"
                variant={s === size ? "secondary" : "outline"}
                onClick={() => setSize(s)}
              >
                {s.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("AFFILIATE.BADGE_GENERATOR.THEME")}
          </span>
          <div data-slot="button-group" className="flex">
            {THEMES.map((th) => (
              <Button
                key={th}
                size="xs"
                variant={th === theme ? "secondary" : "outline"}
                onClick={() => setTheme(th)}
              >
                {t(`THEME.${th.toUpperCase()}` as "THEME.DARK")}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("AFFILIATE.BADGE_GENERATOR.LOCALE")}
          </span>
          <Select
            value={locale}
            onValueChange={(v) => {
              const next = LOCALES.find((l) => l === v);
              if (next) setLocale(next);
            }}
          >
            <SelectTrigger size="sm" className="w-24">
              <SelectValue>{locale.toUpperCase()}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {LOCALES.map((l) => (
                <SelectItem key={l} value={l}>
                  {l.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("AFFILIATE.BADGE_GENERATOR.FORMAT")}
          </span>
          <div data-slot="button-group" className="flex">
            {FORMATS.map((f) => (
              <Button
                key={f}
                size="xs"
                variant={f === format ? "secondary" : "outline"}
                onClick={() => setFormat(f)}
              >
                {f.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-4">
        <span className="mb-2 block font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
          {t("AFFILIATE.BADGE_GENERATOR.PREVIEW")}
        </span>
        <div className="relative flex min-h-30 items-center justify-center overflow-hidden rounded-sm border border-border bg-muted/50 p-6">
          {/* Plain img, not next/image: the badge is an already-optimized
              same-origin SVG with a live-changing query string. The optimizer
              adds nothing and 400s on the small (w=16) srcset candidate that
              `width={0}` generates, blanking the preview. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={previewUrl}
            src={previewUrl}
            alt={t("AFFILIATE.BADGE_GENERATOR.BADGE_ALT", APP_VALUES)}
            className="h-auto max-w-full"
          />
          <CopyButton
            text={badgeAbsoluteUrl}
            className="absolute top-2 right-2 text-muted-foreground transition-colors hover:text-foreground"
          />
        </div>
      </div>

      <div>
        <span className="mb-2 block font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
          {t("AFFILIATE.BADGE_GENERATOR.EMBED_CODE")}
        </span>
        <Tabs defaultValue="html">
          <TabsList variant="line">
            {EMBED_FORMATS.map((ef) => (
              <TabsTrigger key={ef.key} value={ef.key}>
                {ef.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {EMBED_FORMATS.map((ef) => (
            <TabsContent key={ef.key} value={ef.key}>
              <div className="group relative overflow-hidden rounded-sm border border-border bg-card">
                <ShikiHighlighter
                  language={ef.lang}
                  theme={{ dark: "vitesse-dark", light: "vitesse-light" }}
                  addDefaultStyles={false}
                  showLanguage={false}
                  defaultColor="light-dark()"
                  className="[&_pre]:bg-transparent! [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:leading-relaxed [&_pre]:break-all [&_pre]:whitespace-pre-wrap"
                >
                  {ef.code}
                </ShikiHighlighter>
                <CopyButton
                  text={ef.code}
                  toastMessage={t("AFFILIATE.BADGE_GENERATOR.COPIED")}
                  className="absolute top-2 right-2 text-muted-foreground transition-colors hover:text-foreground"
                />
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
}
