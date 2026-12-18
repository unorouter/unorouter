import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Link, localeUrl } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icons/icon-map";
import { env } from "@/lib/config/env";
import { JsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbListSchema } from "@/lib/seo/structured-data";
import { serverLocale } from "@/lib/utils/server";
import { getTranslations } from "next-intl/server";
import NextLink from "next/link";

const SECTIONS = [
  { icon: "message-circle", key: "SUPPORT" },
  { icon: "newspaper", key: "MODELS" },
  { icon: "sparkles", key: "FREE" },
] as const satisfies readonly { icon: IconName; key: string }[];

interface PageProps {
  params: Promise<{ locale: string }>;
}

export function generateMetadata(props: PageProps) {
  return pageMetadata({
    props,
    namespace: "DISCORD",
    href: "/discord",
    badge: "banner",
  });
}

export default async function DiscordPage(props: PageProps) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const inviteUrl = env.discordUrl;

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <JsonLd
        id="discord-breadcrumb"
        data={buildBreadcrumbListSchema([
          { name: t("NAV.HOME"), url: localeUrl(locale, "/") },
          {
            name: t("DISCORD.TITLE", APP_VALUES),
            url: localeUrl(locale, "/discord"),
          },
        ])}
      />
      <div className="flex flex-col items-center text-center">
        <div className="mb-6 flex size-16 items-center justify-center rounded-2xl border bg-[#5865F2]/10 text-[#5865F2]">
          <Icon name="brand-discord" className="size-9" />
        </div>
        <h1 className="mb-4 text-3xl font-bold sm:text-4xl">
          {t("DISCORD.TITLE", APP_VALUES)}
        </h1>
        <p className="mb-8 max-w-2xl leading-relaxed text-muted-foreground">
          {t("DISCORD.INTRO", APP_VALUES)}
        </p>
        {inviteUrl && (
          <Button
            size="lg"
            nativeButton={false}
            render={
              <NextLink
                href={inviteUrl}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <Icon name="brand-discord" className="size-5" />
            {t("DISCORD.JOIN")}
          </Button>
        )}
      </div>

      <ul className="mt-14 grid gap-4 sm:grid-cols-3">
        {SECTIONS.map((section) => (
          <li key={section.key} className="rounded-xl border p-5">
            <Icon name={section.icon} className="mb-3 size-5 text-primary" />
            <h2 className="mb-2 font-semibold">
              {t(`DISCORD.${section.key}_TITLE`)}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t(`DISCORD.${section.key}_DESC`)}
            </p>
          </li>
        ))}
      </ul>

      <section className="mt-4 rounded-xl border p-5">
        <div className="mb-2 flex items-center gap-2">
          <Icon name="gift" className="size-5 text-primary" />
          <h2 className="font-semibold">{t("DISCORD.REWARDS_TITLE")}</h2>
        </div>
        <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
          {t("DISCORD.REWARDS_DESC")}
        </p>
        <Link
          href={{
            pathname: "/blog/[slug]",
            params: { slug: "discord-community" },
          }}
          className="text-sm font-medium text-primary hover:underline"
        >
          {t("DISCORD.REWARDS_LINK")}
        </Link>
      </section>
    </main>
  );
}
