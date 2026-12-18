import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { FREE_API_POSTS } from "@/components/pages/blog/free-api-posts";
import {
  directoryModels,
  ModelsDirectory,
} from "@/components/pages/navbar/models/models-directory";
import { ModelsPage } from "@/components/pages/navbar/models/models-page";
import { Link, localeUrl } from "@/i18n/navigation";
import { emptyPageData, getModelsPageData } from "@/lib/api/page-data";
import { APP_VALUES } from "@/lib/config/constants";
import { JsonLd } from "@/lib/seo/json-ld";
import { getPageMetadata, ogBadge } from "@/lib/seo/metadata";
import {
  buildBreadcrumbListSchema,
  buildCollectionPageSchema,
} from "@/lib/seo/structured-data";
import { modelSlug, vendorSlug } from "@/lib/utils/base";
import { serverLocale } from "@/lib/utils/server";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";

// Offline models keep their pages, so they count and get a link too.
async function getDirectory() {
  const catalog = await getCatalog(false, true).catch(() => null);
  const groups = directoryModels(catalog?.models ?? []);
  const total = groups.reduce((sum, g) => sum + g.models.length, 0);
  // Rounded down so the snippet stays stable while the catalog moves.
  return { groups, count: total >= 100 ? Math.floor(total / 50) * 50 : 0 };
}

async function metaCopy(locale: Locale) {
  const t = await getTranslations({ locale });
  const directory = await getDirectory();
  const values = { ...APP_VALUES, count: directory.count };
  return {
    directory,
    keywords: t("MODELS.META.KEYWORDS", APP_VALUES),
    title:
      directory.count > 0
        ? t("MODELS.META.TITLE_COUNT", values)
        : t("MODELS.META.TITLE", APP_VALUES),
    description:
      directory.count > 0
        ? t("MODELS.META.DESCRIPTION_COUNT", values)
        : t("MODELS.META.DESCRIPTION", APP_VALUES),
  };
}

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await serverLocale(props);
  const copy = await metaCopy(locale);
  return getPageMetadata({
    locale,
    href: "/models",
    title: copy.title,
    description: copy.description,
    keywords: copy.keywords,
    ogImage: ogBadge("sponsor", locale),
  });
}

export default async function Page(props: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await serverLocale(props);
  const pageData = getModelsPageData().catch(() => emptyPageData());
  const t = await getTranslations({ locale });
  const copy = await metaCopy(locale);
  const data = await pageData;
  const topModels = data.topModels;

  return (
    <>
      <JsonLd
        id="models-breadcrumb"
        data={buildBreadcrumbListSchema([
          { name: t("NAV.HOME"), url: localeUrl(locale, "/") },
          { name: t("NAV.MODELS"), url: localeUrl(locale, "/models") },
        ])}
      />
      <JsonLd
        id="models-collection"
        data={buildCollectionPageSchema({
          name: copy.title,
          description: copy.description,
          url: localeUrl(locale, "/models"),
          items: topModels
            .filter((m) => vendorSlug(m.vendorName))
            .map((m) => ({
              name: m.name,
              url: localeUrl(locale, {
                pathname: "/models/[...slug]",
                params: {
                  slug: [vendorSlug(m.vendorName), modelSlug(m.name)],
                },
              }),
              description: m.description ?? m.vendorName,
            })),
        })}
      />
      <ModelsPage firstScreen={data.firstScreen} />

      <ModelsDirectory
        locale={locale}
        title={t("MODELS.DIRECTORY_TITLE")}
        groups={copy.directory.groups}
      />

      <section className="border-t border-border/50 px-4 py-8 md:px-6">
        <div className="mx-auto w-full max-w-360">
          <h2 className="mb-4 text-sm font-bold tracking-wider text-muted-foreground uppercase">
            {t("MODELS.FREE_API_GUIDES")}
          </h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {FREE_API_POSTS.map((post) => (
              <li key={post.slug}>
                <Link
                  href={{
                    pathname: "/blog/[slug]",
                    params: { slug: post.slug },
                  }}
                  prefetch={false}
                  className="underline underline-offset-4"
                >
                  {t(post.title, APP_VALUES)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {data.vendorNames.length > 0 && (
        <section className="border-t border-border/50 px-4 py-8 md:px-6">
          <div className="mx-auto w-full max-w-360">
            <h2 className="mb-4 text-sm font-bold tracking-wider text-muted-foreground uppercase">
              {t("MODELS.VENDOR.BROWSE_ALL")}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {data.vendorNames
                .filter((vendor) => vendorSlug(vendor))
                .map((vendor) => (
                  <li key={vendor}>
                    <Link
                      href={{
                        pathname: "/models/[...slug]",
                        params: { slug: [vendorSlug(vendor)] },
                      }}
                      prefetch={false}
                      className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                    >
                      <VendorIcon vendor={vendor} size={14} />
                      {vendor}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
