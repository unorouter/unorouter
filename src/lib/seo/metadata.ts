import { getPathname } from "@/i18n/navigation";
import { type Pathname, routing } from "@/i18n/routing";
import {
  BLOG_REGISTRY,
  DOCS_REGISTRY,
  LEGAL_REGISTRY,
  type SeoTimestampSlug,
} from "@/i18n/registry";
import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { APP_VALUES, LANGUAGES, LOCALES } from "../config/constants";
import { serverLocale } from "../utils/server";
import { getTranslations } from "next-intl/server";
import { env } from "../config/env";
import {
  buildBadgeUrl,
  type BadgeFormat,
  type BadgeType,
  type StandaloneBadgeType,
  type Theme,
} from "../validation/badge";

// Model and vendor pages are thin and near identical across languages: only the
// languages with their own search traffic are indexed, sitemapped and linked as
// alternates, or the other 10 stay discoverable through hreflang.
export const MODEL_PAGE_LOCALES = [
  "en",
  "id",
  "ru",
  "pt-BR",
  "vi",
  "es",
  "pl",
  "de",
] as const satisfies readonly Locale[];

// Blog posts and the blog index: the only languages with blog search clicks.
export const BLOG_PAGE_LOCALES = [
  "en",
  "id",
  "pt-BR",
] as const satisfies readonly Locale[];

// A post written for one market is indexed only in its own languages.
export function blogIndexLocales(entry: {
  slug: string;
  locales?: readonly Locale[];
}): readonly Locale[] {
  return entry.locales ?? BLOG_PAGE_LOCALES;
}

function buildAlternateLanguages(
  locale: Locale,
  href: Pathname,
  locales: readonly Locale[] = routing.locales,
): Record<string, string> | undefined {
  // A page outside its own hreflang set would break reciprocity for the whole cluster.
  if (!locales.includes(locale) || locales.length < 2) return undefined;
  const languages: Record<string, string> = {};
  for (const loc of locales) {
    languages[loc] = getPathname({ locale: loc, href });
  }
  languages["x-default"] = getPathname({ locale: LOCALES[0], href });
  return languages;
}

export function ogBadge(
  variant: BadgeType | StandaloneBadgeType,
  locale: string,
  opts: {
    theme?: Theme;
    format?: BadgeFormat;
    model?: string;
    models?: string[];
  } = {},
) {
  return buildBadgeUrl(variant, {
    locale,
    theme: opts.theme ?? "dark",
    format: opts.format ?? "png",
    size: "og",
    model: opts.model,
    models: opts.models,
    v: Number(process.env.NEXT_PUBLIC_BUILD_DATE?.replaceAll("-", "")) || 1,
  });
}

type MetadataParams = {
  locale: Locale;
  href: Pathname;
  canonicalHref?: Pathname;
  title: string;
  description: string;
  keywords: string;
  ogImage?: string;
  robots?: boolean;
  locales?: readonly Locale[];
  article?: { publishedTime: string; modifiedTime: string };
};

export async function pageMetadata(opts: {
  props: { params: Promise<{ locale: string }> };
  namespace: string;
  href: Pathname;
  badge?: Parameters<typeof ogBadge>[0];
  canonicalHref?: Pathname;
  robots?: boolean;
}): Promise<Metadata> {
  const locale = await serverLocale(opts.props);
  const t = await getTranslations({ locale });
  const key = (leaf: string) =>
    `${opts.namespace}.META.${leaf}` as Parameters<typeof t>[0];
  return getPageMetadata({
    locale,
    href: opts.href,
    canonicalHref: opts.canonicalHref,
    robots: opts.robots,
    title: t(key("TITLE"), APP_VALUES),
    description: t(key("DESCRIPTION"), APP_VALUES),
    keywords: t(key("KEYWORDS"), APP_VALUES),
    ogImage: opts.badge ? ogBadge(opts.badge, locale) : undefined,
  });
}

export const TITLE_LIMIT = 60;

// Search results cut titles near 60 characters. A long title drops its brand
// suffix (or leading "Brand:" label) rather than its subject; the brand still
// ships as og:site_name.
// A short title without the brand ("Cards", "Platform API") gets it appended.
export function fitTitle(title: string): string {
  const suffix = ` | ${env.appName}`;
  if (!title.includes(env.appName)) {
    return title.length + suffix.length <= TITLE_LIMIT ? title + suffix : title;
  }
  if (title.length <= TITLE_LIMIT) return title;
  const match = title.match(new RegExp(`\\s*(?:[|\\-]|｜)\\s*${env.appName}$`));
  if (match) return title.slice(0, match.index);
  const prefix = title.match(new RegExp(`^${env.appName}\\s*[:：]\\s*`));
  return prefix ? title.slice(prefix[0].length) : title;
}

export function getPageMetadata(params: MetadataParams): Metadata {
  const title = fitTitle(params.title);
  const canonicalTarget = params.canonicalHref ?? params.href;
  const canonicalPath = getPathname({
    locale: params.locale,
    href: canonicalTarget,
  });
  const shouldIndex = params.robots ?? true;
  const ogImageUrl = params.ogImage ?? ogBadge("hero", params.locale);
  // Every badge template renders its og size at 1200x630; other images vary.
  const ogImageSize = ogImageUrl.includes("/api/ops/badge/")
    ? { width: 1200, height: 630 }
    : {};

  return {
    metadataBase: new URL(env.appUrl),
    title,
    description: params.description,
    keywords: params.keywords.split(", "),
    icons: {
      icon: [
        { url: "/images/logo/logo.svg", type: "image/svg+xml" },
        { url: "/favicon.ico", sizes: "any" },
        {
          url: "/images/icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          url: "/images/icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
        },
      ],
      apple: { url: "/images/icons/apple-icon.png", sizes: "180x180" },
    },
    manifest: `/${params.locale}/manifest.webmanifest`,
    ...(env.googleSiteVerification && {
      verification: { google: env.googleSiteVerification },
    }),
    other: { "google-adsense-account": "ca-pub-8476786816449555" },
    alternates: {
      canonical: canonicalPath,
      languages: buildAlternateLanguages(
        params.locale,
        canonicalTarget,
        params.locales,
      ),
      types: {
        "application/rss+xml": `/${params.locale}/blog/feed.xml`,
      },
    },
    openGraph: {
      title,
      description: params.description,
      ...(params.article
        ? { type: "article", ...params.article }
        : { type: "website" }),
      url: canonicalPath,
      locale: LANGUAGES.find((l) => l.locale === params.locale)?.ogLocale,
      alternateLocale: LANGUAGES.filter(
        (l) =>
          l.locale !== params.locale &&
          (params.locales ?? routing.locales).some((x) => x === l.locale),
      ).map((l) => l.ogLocale),
      siteName: env.appName,
      images: [
        {
          url: ogImageUrl,
          alt: title,
          ...ogImageSize,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: params.description,
      ...(env.twitterHandle && {
        site: env.twitterHandle,
        creator: env.twitterHandle,
      }),
      images: [
        {
          url: ogImageUrl,
          alt: title,
        },
      ],
    },
    // noindex pages still pass link equity: locale copies of model pages are
    // noindex but link to indexed ones.
    robots: {
      index: shouldIndex,
      follow: true,
      nocache: !shouldIndex,
      googleBot: {
        index: shouldIndex,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

// Head for a route resolving to notFound(). The head streams before the body,
// so the 200 is already committed and cannot be changed. An empty metadata
// object would inherit the parent's "index, follow" plus a locale-root
// canonical, which Google reports as a soft 404.
export async function notFoundMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: t("MAIN.NOT_FOUND.TITLE"),
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: { index: false, follow: false },
    },
    alternates: { canonical: null },
  };
}

type SeoTimestamp = {
  published: string;
  modified: string;
};

const seoTimestamps: Record<string, SeoTimestamp> = Object.fromEntries(
  [
    ...DOCS_REGISTRY.map((d) => [d.slug, d] as const),
    ...BLOG_REGISTRY.map((b) => [`blog/${b.slug}`, b] as const),
    ...LEGAL_REGISTRY.map((l) => [l.slug, l] as const),
  ].map(([slug, entry]) => [
    slug,
    {
      published: entry.date,
      modified: ("updated" in entry ? entry.updated : undefined) ?? entry.date,
    },
  ]),
);

export function getSeoTimestamps(
  slug: SeoTimestampSlug,
): SeoTimestamp | undefined {
  return seoTimestamps[slug];
}
