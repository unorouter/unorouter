import { GetStartedLink } from "@/components/elements/brand/get-started-link";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { dayjs } from "@/lib/utils/format/date";
import { getFormatter, getTranslations } from "next-intl/server";

export async function PricingSection() {
  const t = await getTranslations();

  return (
    <section className="relative z-10 border-t border-border/50 py-10 lg:py-16">
      <div className="mx-auto max-w-360 px-6">
        <div className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-sm border border-purple-500/30 bg-purple-500/10 px-3 py-1.5">
            <Icon
              name="zap"
              className="h-3 w-3 text-purple-700 dark:text-purple-400"
            />
            <span className="font-mono text-[10px] tracking-[0.2em] text-purple-700 uppercase dark:text-purple-400">
              {t("HOME.HOW_IT_WORKS.LABEL")}
            </span>
          </div>
          <h2 className="text-2xl leading-[1.1] font-bold tracking-tight text-foreground md:text-4xl">
            {t("HOME.HOW_IT_WORKS.TITLE")}{" "}
            <span className="text-muted-foreground">
              {t("HOME.HOW_IT_WORKS.SUBTITLE")}
            </span>
          </h2>
        </div>

        <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-3">
          <StepCard
            num={t("HOME.HOW_IT_WORKS.STEP1_NUM")}
            title={t("HOME.HOW_IT_WORKS.STEP1_TITLE")}
            desc={t("HOME.HOW_IT_WORKS.STEP1_DESC")}
            icon={
              <Icon
                name="user-plus"
                className="h-4 w-4 text-muted-foreground"
              />
            }
          >
            <SignupDemo />
          </StepCard>

          <StepCard
            num={t("HOME.HOW_IT_WORKS.STEP2_NUM")}
            title={t("HOME.HOW_IT_WORKS.STEP2_TITLE")}
            desc={t("HOME.HOW_IT_WORKS.STEP2_DESC")}
            icon={
              <Icon name="wallet" className="h-4 w-4 text-muted-foreground" />
            }
          >
            <TopUpDemo />
          </StepCard>

          <StepCard
            num={t("HOME.HOW_IT_WORKS.STEP3_NUM")}
            title={t("HOME.HOW_IT_WORKS.STEP3_TITLE")}
            desc={t("HOME.HOW_IT_WORKS.STEP3_DESC")}
            icon={<Icon name="key" className="h-4 w-4 text-muted-foreground" />}
          >
            <ApiKeyDemo />
          </StepCard>
        </div>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 font-mono text-xs sm:flex-row">
          <GetStartedLink
            className="flex h-11 w-full items-center justify-center gap-2 bg-primary px-8 font-bold tracking-widest text-primary-foreground uppercase transition-colors hover:bg-primary/80 sm:w-auto"
            translationKey="HOME.HOW_IT_WORKS.CTA_PRIMARY"
          />
          <Link
            href="/pricing"
            className="flex h-11 w-full items-center justify-center gap-2 border border-border bg-transparent px-8 font-bold tracking-widest text-foreground uppercase transition-all hover:border-foreground sm:w-auto"
          >
            {t("HOME.HOW_IT_WORKS.CTA_SECONDARY")}
          </Link>
        </div>
      </div>
    </section>
  );
}

function StepCard(props: {
  num: string;
  title: string;
  desc: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card/40 p-4 backdrop-blur-sm transition-colors hover:border-purple-500/40 lg:p-5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-full border border-purple-500/40 bg-purple-500/10 font-mono text-xs font-bold text-purple-700 dark:text-purple-400">
          {props.num}
        </span>
        {props.icon}
      </div>
      <div className="space-y-1.5">
        <h3 className="text-lg font-bold tracking-tight text-foreground md:text-xl">
          {props.title}
        </h3>
        <p className="font-mono text-xs leading-relaxed text-muted-foreground">
          {props.desc}
        </p>
      </div>
      <div className="mt-auto rounded-md border border-border/40 bg-muted/60 p-3 dark:bg-black/40">
        {props.children}
      </div>
    </div>
  );
}

async function SignupDemo() {
  const t = await getTranslations();
  const rows: { icon: "github" | "brand-discord" | "mail"; label: string }[] = [
    { icon: "github", label: t("HOME.HOW_IT_WORKS.SIGNUP_GITHUB") },
    { icon: "brand-discord", label: t("HOME.HOW_IT_WORKS.SIGNUP_DISCORD") },
    { icon: "mail", label: t("HOME.HOW_IT_WORKS.SIGNUP_EMAIL") },
  ];
  return (
    <div className="space-y-1.5">
      {rows.map((row) => (
        <div
          key={row.icon}
          className="flex items-center gap-3 rounded border border-border/40 bg-secondary/60 px-3 py-1.5"
        >
          <Icon name={row.icon} className="h-3.5 w-3.5 text-foreground/80" />
          <span className="font-mono text-[11px] tracking-wide text-foreground/80">
            {row.label}
          </span>
        </div>
      ))}
    </div>
  );
}

async function TopUpDemo() {
  const t = await getTranslations();
  const format = await getFormatter();
  const day = (iso: string) =>
    format.dateTime(dayjs(iso).toDate(), { month: "short", day: "2-digit" });
  const rows: { label: string; amount: string; widthPct: number }[] = [
    { label: day("2026-05-02"), amount: "$50", widthPct: 100 },
    { label: day("2026-04-18"), amount: "$20", widthPct: 50 },
    { label: day("2026-04-04"), amount: "$10", widthPct: 28 },
  ];
  return (
    <div className="space-y-2.5 font-mono text-[11px]">
      <div className="flex items-center gap-3">
        <span className="w-12 shrink-0 text-green-700 dark:text-green-400">
          {t("HOME.HOW_IT_WORKS.TOPUP_FREE_LABEL")}
        </span>
        <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-green-500/20">
          <div className="h-full w-full bg-linear-to-r from-green-500 to-green-400" />
        </div>
        <span className="w-10 shrink-0 text-right font-bold text-green-700 tabular-nums dark:text-green-400">
          {t("HOME.HOW_IT_WORKS.TOPUP_FREE_AMOUNT")}
        </span>
      </div>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-3">
          <span className="w-12 shrink-0 text-foreground/70">{row.label}</span>
          <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-secondary/60">
            <div
              className="h-full bg-linear-to-r from-purple-500 to-purple-400"
              style={{ width: `${row.widthPct}%` }}
            />
          </div>
          <span className="w-10 shrink-0 text-right font-bold text-foreground tabular-nums">
            {row.amount}
          </span>
        </div>
      ))}
    </div>
  );
}

async function ApiKeyDemo() {
  const t = await getTranslations();
  const envVarLabel = `${APP_VALUES.appName.toUpperCase()}_API_KEY`;
  return (
    <div className="space-y-2">
      <div className="font-mono text-[10px] tracking-[0.2em] text-foreground/70 uppercase">
        {envVarLabel}
      </div>
      <div className="flex items-center justify-between gap-3 rounded border border-border/40 bg-secondary/60 px-3 py-2.5">
        <code className="truncate font-mono text-[11px] tracking-tight text-foreground/90">
          sk-{"•".repeat(24)}
        </code>
        <Icon
          name="copy"
          className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
        />
      </div>
      <div className="font-mono text-[10px] text-muted-foreground">
        {t("HOME.HOW_IT_WORKS.API_KEY_COMPATIBLE")}
      </div>
    </div>
  );
}
