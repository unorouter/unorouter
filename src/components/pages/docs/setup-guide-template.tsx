import { ApiKeyCodeBlock } from "@/components/elements/code/api-key-code-block";
import { highlightCode } from "@/components/elements/code/code-block";
import { PageHeader } from "@/components/elements/content/page-header";
import { GetStartedButton } from "@/components/elements/brand/get-started-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TOCLayout } from "@/components/layout/docs/toc";
import { createTOC } from "@/components/layout/docs/toc-utils";
import { OSTabs } from "@/components/pages/docs/os/os-tabs";
import { OSCodeBlock } from "@/components/pages/docs/os/os-code-block";
import { buildOSVariants } from "@/components/pages/docs/os/os-code-helpers";
import { DocImage } from "@/components/pages/docs/doc-parts";
import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { Icon } from "@/components/ui/icon";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import { modelHref } from "@/lib/utils/base";
import { serverLocale } from "@/lib/utils/server";
import {
  getCachedFreeChatModels,
  getDocsApiKey,
  getModelTokenLimits,
} from "@/lib/api/page-data";
import { APP_VALUES } from "@/lib/config/constants";
import { OS } from "@/lib/types/enums";
import type { TranslationKey } from "@/lib/config/constants";
import type { TOCItemType } from "fumadocs-core/toc";
import { getFormatter, getTranslations } from "next-intl/server";
import {
  getGuideRelatedPosts,
  translated,
} from "@/components/pages/blog/posts";
import { docKey } from "./doc-template";
import type { SetupCompatibility, SetupGuide, SetupStep } from "./setup-guides";

// Guide texts mark file names, URLs and commands with backticks.
function inlineCode(text: string) {
  return text.split("`").map((part, i) =>
    i % 2 === 1 ? (
      <code key={i} className="font-mono text-foreground">
        {part}
      </code>
    ) : (
      part
    ),
  );
}

type CompatRow = { key: keyof SetupCompatibility; labelKey: TranslationKey };

const COMPAT_ROWS: CompatRow[] = [
  {
    key: "chatCompletions",
    labelKey: "DOCS.SETUP_GUIDE.COMPAT_CHAT_COMPLETIONS",
  },
  { key: "messages", labelKey: "DOCS.SETUP_GUIDE.COMPAT_MESSAGES" },
  { key: "responses", labelKey: "DOCS.SETUP_GUIDE.COMPAT_RESPONSES" },
  { key: "streaming", labelKey: "DOCS.SETUP_GUIDE.COMPAT_STREAMING" },
  { key: "toolCalling", labelKey: "DOCS.SETUP_GUIDE.COMPAT_TOOL_CALLING" },
  { key: "images", labelKey: "DOCS.SETUP_GUIDE.COMPAT_IMAGES" },
];

export async function SetupGuideTemplate(props: { guide: SetupGuide }) {
  const guide = props.guide;
  const t = await getTranslations();
  const format = await getFormatter();
  const docs = await getDocsApiKey();
  const freeList = await getCachedFreeChatModels(5);
  const freeModels = freeList.map((m) => m.name);
  const models = freeModels.length > 0 ? freeModels : guide.recommendedModels;
  const vendorOf = new Map(freeList.map((m) => [m.name, m.vendor]));

  const hasSteps = guide.steps.length > 0;
  const hasCompat = COMPAT_ROWS.some((row) => guide.compatibility[row.key]);
  const hasGotchas = (guide.gotchaKeys?.length ?? 0) > 0;
  const faq = guide.faq ?? [];
  const definition = guide.definition;
  const errors = guide.errors;
  const picks = guide.picks;
  const relatedPosts = getGuideRelatedPosts(guide.slug, await serverLocale());

  const fullUrl = guide.apiPath
    ? `${guide.baseUrl}${guide.apiPath}`
    : guide.baseUrl;
  const quickConfigCode = `${t("DOCS.SETUP_GUIDE.BASE_URL_LABEL")}: ${fullUrl}
${t("DOCS.SETUP_GUIDE.API_KEY_LABEL")}: ${docs.placeholder}`;

  const hasOverview = t.has(docKey(guide.i18nPrefix, "OVERVIEW_DESC"));

  const h2 = (title: string, url: string): TOCItemType => ({
    title,
    url,
    depth: 2,
  });
  const tocItems: TOCItemType[] = [
    ...(definition
      ? [h2(t(definition.titleKey, APP_VALUES), "#what-is-a-proxy")]
      : []),
    ...(hasOverview
      ? [h2(t("DOCS.SETUP_GUIDE.TOC_OVERVIEW"), "#overview")]
      : []),
    h2(t("DOCS.SETUP_GUIDE.TOC_QUICK_CONFIG"), "#quick-config"),
    ...(hasCompat
      ? [h2(t("DOCS.SETUP_GUIDE.TOC_COMPATIBILITY"), "#compatibility")]
      : []),
    ...(guide.extension
      ? [h2(t(guide.extension.titleKey, APP_VALUES), "#extension")]
      : []),
    ...(hasSteps
      ? [
          h2(t("DOCS.SETUP_GUIDE.TOC_STEPS"), "#steps"),
          ...guide.steps.map((step, idx) => ({
            title: t(step.titleKey, APP_VALUES),
            url: `#step-${idx + 1}`,
            depth: 3,
          })),
        ]
      : []),
    ...(guide.install
      ? [h2(t(guide.install.titleKey, APP_VALUES), "#install")]
      : []),
    ...(picks ? [h2(t(picks.titleKey), "#which-model")] : []),
    h2(t("DOCS.SETUP_GUIDE.TOC_MODELS"), "#models"),
    ...(hasGotchas ? [h2(t("DOCS.SETUP_GUIDE.TOC_GOTCHAS"), "#gotchas")] : []),
    ...(errors
      ? [
          h2(t(errors.titleKey, APP_VALUES), "#errors"),
          ...errors.items.map((item) => ({
            title: t(item.titleKey, APP_VALUES),
            url: `#error-${item.id}`,
            depth: 3,
          })),
        ]
      : []),
    ...(faq.length > 0 ? [h2(t("DOCS.SETUP_GUIDE.TOC_FAQ"), "#faq")] : []),
  ];

  const toc = createTOC(tocItems, t("DOCS.TOC_TITLE"));

  const osVariants = guide.quickStart
    ? await buildOSVariants({
        windows: { code: guide.quickStart[OS.WINDOWS], language: "powershell" },
        macos: { code: guide.quickStart[OS.MACOS], language: "bash" },
        linux: { code: guide.quickStart[OS.LINUX], language: "bash" },
      })
    : null;

  // OpenCode needs every model spelled out in its config, so the sample block
  // is filled with real ids rather than a placeholder. Without a limit it
  // assumes a small window and compacts the session long before the real one.
  const limits = guide.steps.some((s) =>
    s.code?.value.includes("__FREE_MODEL_KEYS__"),
  )
    ? await getModelTokenLimits(models)
    : new Map<string, { context: number; output?: number }>();
  const freeModelKeys = models
    .map((id) => {
      const limit = limits.get(id);
      if (!limit) return `        "${id}": {}`;
      const output = limit.output ?? Math.min(limit.context, 32768);
      return `        "${id}": { "limit": { "context": ${limit.context}, "output": ${output} } }`;
    })
    .join(",\n");
  const fillCode = (value: string) =>
    value.replace("__FREE_MODEL_KEYS__", freeModelKeys);

  const stepCodeHtml = await Promise.all(
    guide.steps.map((step) =>
      step.code
        ? highlightCode(fillCode(step.code.value), step.code.lang)
        : null,
    ),
  );

  const plainCodeHtml = (steps: SetupStep[]) =>
    Promise.all(
      steps.map((step) =>
        step.code ? highlightCode(step.code.value, step.code.lang) : null,
      ),
    );
  const installCodeHtml = await plainCodeHtml(guide.install?.steps ?? []);
  const extensionCodeHtml = await plainCodeHtml(guide.extension?.steps ?? []);

  const stepList = (steps: SetupStep[], codeHtml: (string | null)[]) => (
    <ol className="space-y-6 text-sm text-muted-foreground">
      {steps.map((step, idx) => (
        <li key={step.titleKey} className="flex gap-3">
          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-xs text-foreground">
            {idx + 1}
          </span>
          <div className="min-w-0 flex-1">
            <strong className="text-foreground">
              {t(step.titleKey, APP_VALUES)}
            </strong>
            <p className="mt-1">{inlineCode(t(step.bodyKey, APP_VALUES))}</p>
            {step.image ? (
              <div className="mt-3">
                <DocImage
                  src={step.image.src}
                  alt={t(step.image.altKey, APP_VALUES)}
                  width={step.image.width}
                  height={step.image.height}
                  natural
                />
              </div>
            ) : null}
            {step.code && codeHtml[idx] ? (
              <div className="mt-3">
                <ApiKeyCodeBlock
                  html={codeHtml[idx]}
                  code={step.code.value}
                  language={step.code.lang}
                  placeholder={docs.placeholder}
                />
              </div>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );

  const osInput = (c: { lang: string; value: string }) => ({
    code: c.value,
    language: c.lang,
  });
  const stepOsVariants = await Promise.all(
    guide.steps.map((step) =>
      step.osCode
        ? buildOSVariants({
            windows: osInput(step.osCode[OS.WINDOWS]),
            macos: osInput(step.osCode[OS.MACOS]),
            linux: osInput(step.osCode[OS.LINUX]),
          })
        : null,
    ),
  );

  return (
    <TOCLayout toc={toc}>
      <div className="mx-auto max-w-3xl px-6 py-16">
        <nav
          aria-label="Breadcrumb"
          className="mb-8 flex items-center justify-center gap-1.5 font-mono text-[11px] tracking-wide text-muted-foreground"
        >
          <Link
            href="/docs/integrations"
            className="transition-colors hover:text-foreground"
          >
            {t("DOCS_INDEX.TITLE")}
          </Link>
          <Icon name="chevron-right" className="h-3 w-3 shrink-0" />
          <span className="text-foreground">{t(guide.badgeKey)}</span>
        </nav>
        <div className="mb-6 flex justify-center">
          <div className="relative">
            <div
              className={`absolute inset-0 ${guide.color.glow} rounded-full blur-xl`}
            />
            <GuideIcon
              iconKey={guide.iconKey}
              logoSrc={guide.logoSrc}
              logoBg={guide.logoBg}
              logoMono={guide.logoMono}
              accentClass={guide.color.accent}
              size={64}
            />
          </div>
        </div>
        <PageHeader
          badge={t(guide.badgeKey, APP_VALUES)}
          title={t(guide.titleKey, APP_VALUES)}
          subtitle={t(guide.subtitleKey, APP_VALUES)}
          color={
            guide.color.accent.startsWith("text-")
              ? undefined
              : guide.color.accent
          }
        />

        {definition ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="what-is-a-proxy">
              {t(definition.titleKey, APP_VALUES)}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t(definition.bodyKey, APP_VALUES)}
            </p>
          </section>
        ) : null}

        {/* Overview (only when the guide defines a description) */}
        {hasOverview && (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="overview">
              {t("DOCS.SETUP_GUIDE.OVERVIEW")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {inlineCode(
                t(docKey(guide.i18nPrefix, "OVERVIEW_DESC"), APP_VALUES),
              )}
            </p>
          </section>
        )}

        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold" id="quick-config">
            {t("DOCS.SETUP_GUIDE.QUICK_CONFIG")}
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            {t("DOCS.SETUP_GUIDE.QUICK_CONFIG_DESC")}
          </p>
          <ApiKeyCodeBlock
            html={await highlightCode(quickConfigCode, "text")}
            code={quickConfigCode}
            language="text"
            placeholder={docs.placeholder}
          />
        </section>

        {hasCompat ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="compatibility">
              {t("DOCS.SETUP_GUIDE.COMPATIBILITY")}
            </h2>
            <div className="flex flex-wrap gap-2">
              {COMPAT_ROWS.filter((row) => guide.compatibility[row.key]).map(
                (row) => (
                  <Badge key={row.key} variant="secondary">
                    {t(row.labelKey)}
                  </Badge>
                ),
              )}
            </div>
          </section>
        ) : null}

        {guide.extension ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="extension">
              {t(guide.extension.titleKey, APP_VALUES)}
            </h2>
            <p className="mb-6 text-sm text-muted-foreground">
              {t.rich(guide.extension.descKey, {
                ...APP_VALUES,
                repo: (chunks) => (
                  <a
                    href={guide.extension?.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4"
                  >
                    {chunks}
                  </a>
                ),
              })}
            </p>
            {stepList(guide.extension.steps, extensionCodeHtml)}
          </section>
        ) : null}

        {hasSteps ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="steps">
              {t("DOCS.SETUP_GUIDE.STEPS")}
            </h2>
            <ol className="space-y-6 text-sm text-muted-foreground">
              {guide.steps.map((step, idx) => (
                <li
                  key={step.titleKey}
                  id={`step-${idx + 1}`}
                  className="flex gap-3"
                >
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-xs text-foreground">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="text-foreground">
                      {t(step.titleKey, APP_VALUES)}
                    </strong>
                    <p className="mt-1">
                      {inlineCode(t(step.bodyKey, APP_VALUES))}
                    </p>
                    {step.image ? (
                      <div className="mt-3">
                        <DocImage
                          src={step.image.src}
                          alt={t(step.image.altKey, APP_VALUES)}
                          width={step.image.width}
                          height={step.image.height}
                          natural
                        />
                      </div>
                    ) : null}
                    {step.code && stepCodeHtml[idx] ? (
                      <div className="mt-3">
                        <ApiKeyCodeBlock
                          html={stepCodeHtml[idx]}
                          code={fillCode(step.code.value)}
                          language={step.code.lang}
                          placeholder={docs.placeholder}
                        />
                      </div>
                    ) : null}
                    {stepOsVariants[idx] ? (
                      <div className="mt-3">
                        <OSCodeBlock
                          variants={stepOsVariants[idx]}
                          placeholder={docs.placeholder}
                        />
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>

            {errors ? (
              <p className="mt-6 text-sm text-muted-foreground">
                {t.rich(errors.hintKey, {
                  ...APP_VALUES,
                  errors: (chunks) => (
                    <a href="#errors" className="underline underline-offset-4">
                      {chunks}
                    </a>
                  ),
                })}
              </p>
            ) : null}

            {/* CLI shell quickstart (OS tabs) when present */}
            {osVariants ? (
              <div className="mt-8">
                <OSCodeBlock
                  variants={osVariants}
                  placeholder={docs.placeholder}
                />
              </div>
            ) : null}
          </section>
        ) : osVariants ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="steps">
              {t("DOCS.SETUP_GUIDE.STEPS")}
            </h2>
            <OSTabs
              windowsContent={
                <ApiKeyCodeBlock
                  html={osVariants[OS.WINDOWS].html}
                  code={osVariants[OS.WINDOWS].code}
                  language="powershell"
                  placeholder={docs.placeholder}
                />
              }
              macosContent={
                <ApiKeyCodeBlock
                  html={osVariants[OS.MACOS].html}
                  code={osVariants[OS.MACOS].code}
                  language="bash"
                  placeholder={docs.placeholder}
                />
              }
              linuxContent={
                <ApiKeyCodeBlock
                  html={osVariants[OS.LINUX].html}
                  code={osVariants[OS.LINUX].code}
                  language="bash"
                  placeholder={docs.placeholder}
                />
              }
            />
          </section>
        ) : null}

        {guide.install ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="install">
              {t(guide.install.titleKey, APP_VALUES)}
            </h2>
            <p className="mb-6 text-sm text-muted-foreground">
              {t.rich(guide.install.descKey, {
                ...APP_VALUES,
                guide: (chunks) =>
                  guide.install?.guideSlug ? (
                    <Link
                      href={{
                        pathname: "/docs/integrations/[slug]",
                        params: { slug: guide.install.guideSlug },
                      }}
                      className="underline underline-offset-4"
                    >
                      {chunks}
                    </Link>
                  ) : (
                    chunks
                  ),
              })}
            </p>
            {stepList(guide.install.steps, installCodeHtml)}
          </section>
        ) : null}

        {picks ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="which-model">
              {t(picks.titleKey)}
            </h2>
            <Table>
              <TableHeader>
                <TableRow>
                  {picks.columnKeys.map((key) => (
                    <TableHead key={key}>{t(key)}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {picks.rows.map((row) => (
                  <TableRow key={row.model}>
                    <TableCell>{t(row.useKey)}</TableCell>
                    <TableCell className="font-mono">
                      <Link
                        href={modelHref(row.model)}
                        prefetch={false}
                        className="underline underline-offset-4"
                      >
                        {row.model}
                      </Link>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {format.number(row.usdPer100, {
                        style: "currency",
                        currency: "USD",
                        currencyDisplay: "narrowSymbol",
                      })}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {format.number(row.seconds, {
                        style: "unit",
                        unit: "second",
                      })}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {format.number(row.successPct / 100, {
                        style: "percent",
                      })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="mt-3 text-xs text-muted-foreground">
              {t(picks.measuredKey)}
            </p>
            <div className="mt-4 space-y-3 text-sm text-muted-foreground">
              {picks.adviceKeys.map((key) => (
                <p key={key}>{t(key)}</p>
              ))}
            </div>
          </section>
        ) : null}

        {/* Recommended models (runtime free-model list) */}
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold" id="models">
            {t("DOCS.SETUP_GUIDE.BEST_FREE_MODELS", {
              app: t(guide.badgeKey),
            })}
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            {t("DOCS.SETUP_GUIDE.RECOMMENDED_MODELS_DESC")}
          </p>
          <div className="flex flex-wrap gap-2">
            {models.map((model) =>
              // The static fallback list can name models the catalog has since dropped.
              vendorOf.has(model) ? (
                <Badge
                  key={model}
                  variant="outline"
                  className="font-mono hover:bg-muted/50"
                  render={
                    <Link
                      href={modelHref(model, vendorOf.get(model))}
                      prefetch={false}
                    />
                  }
                >
                  {model}
                </Badge>
              ) : (
                <Badge key={model} variant="outline" className="font-mono">
                  {model}
                </Badge>
              ),
            )}
          </div>
        </section>

        {hasGotchas ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="gotchas">
              {t("DOCS.SETUP_GUIDE.GOTCHAS")}
            </h2>
            <ul className="space-y-3 text-sm text-muted-foreground">
              {guide.gotchaKeys!.map((key) => (
                <li key={key} className="flex gap-2">
                  <span className="text-foreground" aria-hidden>
                    !
                  </span>
                  <span>{inlineCode(t(key, APP_VALUES))}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {errors ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="errors">
              {t(errors.titleKey, APP_VALUES)}
            </h2>
            <p className="mb-6 text-sm text-muted-foreground">
              {inlineCode(t(errors.descKey, APP_VALUES))}
            </p>
            <div className="space-y-6">
              {errors.items.map((item) => (
                <div key={item.id}>
                  <h3
                    className="mb-2 text-lg font-semibold"
                    id={`error-${item.id}`}
                  >
                    {t(item.titleKey, APP_VALUES)}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {t.rich(item.bodyKey, {
                      ...APP_VALUES,
                      discord: (chunks) => (
                        <Link
                          href="/discord"
                          className="underline underline-offset-4"
                        >
                          {chunks}
                        </Link>
                      ),
                    })}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {faq.length > 0 ? (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-semibold" id="faq">
              {t("DOCS.SETUP_GUIDE.FAQ")}
            </h2>
            <dl className="space-y-5 text-sm">
              {faq.map((item) => (
                <div key={item.questionKey}>
                  <dt className="font-medium text-foreground">
                    {t(item.questionKey, APP_VALUES)}
                  </dt>
                  <dd className="mt-1 text-muted-foreground">
                    {inlineCode(t(item.answerKey, APP_VALUES))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        {relatedPosts.length > 0 ? (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-semibold">{t("BLOG.RELATED")}</h2>
            <ul className="space-y-2 text-sm">
              {relatedPosts.map((post) => (
                <li key={post.slug}>
                  <Link
                    href={{
                      pathname: "/blog/[slug]",
                      params: { slug: post.slug },
                    }}
                    className="underline underline-offset-4"
                  >
                    {translated(t, post).title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-16 border-t border-border pt-12 text-center">
          <GetStartedButton
            translationKey="DOCS.GENERATE_API_KEY"
            authedTranslationKey="DOCS.GENERATE_API_KEY"
          />
          <Button
            nativeButton={false}
            variant="outline"
            className="ml-3"
            render={<Link href="/models" />}
          >
            {t("NAV.MODELS")}
          </Button>
        </section>
      </div>
    </TOCLayout>
  );
}
