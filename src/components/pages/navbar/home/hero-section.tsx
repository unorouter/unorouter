import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { Link } from "@/i18n/navigation";
import { FloatingIntegrations } from "@/components/pages/navbar/home/floating-integrations";
import { HeroStatsGrid } from "@/components/pages/navbar/home/hero-stats-grid";
import { HeroSubtitle } from "@/components/pages/navbar/home/hero-subtitle";
import { StatsPanel } from "@/components/pages/navbar/home/stats-panel";
import { ScrambleRotate } from "@/components/elements/fx/scramble-rotate";
import { SETUP_GUIDES } from "@/components/pages/docs/setup-guides";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/ui/icon";

export async function HeroSection() {
  const t = await getTranslations();
  const chipTitles = Object.fromEntries(
    SETUP_GUIDES.map((g) => [g.slug, t(g.titleKey, APP_VALUES)]),
  );

  return (
    <main className="relative z-10 mx-auto flex max-w-360 flex-col items-center gap-10 px-6 pt-24 pb-16 lg:flex-row lg:gap-20 lg:pt-48 lg:pb-32">
      <div className="w-full flex-1 space-y-6 text-center lg:space-y-10 lg:text-left">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-3 rounded-sm border border-border bg-secondary px-3 py-1.5 backdrop-blur-md">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
            </span>
            <span className="font-mono text-[10px] tracking-[0.2em] text-foreground/70 uppercase">
              {t("HOME.HERO.BADGE")}
            </span>
          </div>

          {/* The stylised wordmark below says nothing a searcher typed; the
              page heading carries what people actually search for. */}
          <h1 className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
            {t("HOME.HERO.SEO_HEADING")}
          </h1>

          <p className="text-[2.5rem] leading-[1.05] font-bold tracking-tighter text-foreground sm:text-5xl md:text-6xl lg:text-7xl">
            {t("HOME.HERO.TITLE_LINE1")} <br />
            <span className="text-muted-foreground">
              <ScrambleRotate
                words={t("HOME.HERO.TITLE_ROTATE")
                  .split(",")
                  .map((w) => w.trim())
                  .filter((w) => w.length > 0)}
                className="font-mono tracking-wider"
              />
            </span>
            {t("HOME.HERO.TITLE_END")}
          </p>

          <HeroSubtitle />
        </div>

        <div className="flex flex-col items-center justify-center gap-4 font-mono text-xs sm:flex-row lg:justify-start">
          <GetStartedLink
            className="flex h-11 w-full items-center justify-center gap-2 bg-primary px-8 font-bold tracking-widest text-primary-foreground uppercase transition-colors hover:bg-primary/80 sm:w-auto"
            icon={<Icon name="zap" className="h-3.5 w-3.5" />}
          />
          <Link
            href="/models"
            className="group flex h-11 w-full items-center justify-center gap-2 border border-border bg-transparent px-8 font-bold tracking-widest text-foreground uppercase transition-all hover:border-foreground sm:w-auto"
          >
            {t("HOME.HERO.CTA_SECONDARY")}
            <Icon
              name="chevron-right"
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
            />
          </Link>
          <Link
            href="/chat"
            className="group flex h-11 w-full items-center justify-center gap-2 border border-border bg-transparent px-8 font-bold tracking-widest text-foreground uppercase transition-all hover:border-foreground sm:w-auto"
          >
            <Icon name="message-circle" className="h-3.5 w-3.5" />
            {t("HOME.CHAT.CTA_OPEN")}
          </Link>
        </div>

        <Link
          href={{
            pathname: "/docs/integrations/[slug]",
            params: { slug: "janitor-ai" },
          }}
          className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {t("DOCS.JANITOR_AI.TITLE")}
          <Icon name="chevron-right" className="h-3 w-3" />
        </Link>

        <HeroStatsGrid />
      </div>

      <div className="flex w-full max-w-lg flex-1 justify-center lg:max-w-none lg:justify-end">
        <div className="relative w-full max-w-lg">
          <FloatingIntegrations titles={chipTitles} />
          <StatsPanel />
        </div>
      </div>
    </main>
  );
}
