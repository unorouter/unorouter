import { CodeBlock } from "@/components/elements/code/code-block";
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/config/env";
import { getDocsApiKey } from "@/lib/api/page-data";
import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/ui/icon";

export async function CodeSection() {
  const t = await getTranslations();
  const docs = await getDocsApiKey();

  return (
    <section className="relative z-10 border-t border-border/50 bg-background py-16 lg:py-32">
      <div className="mx-auto flex max-w-360 flex-col gap-10 px-6 lg:flex-row lg:gap-20">
        <div className="flex-1 space-y-6 lg:space-y-10">
          <h2 className="text-3xl leading-[1.1] font-bold tracking-tight text-foreground md:text-5xl">
            {t("HOME.CODE.TITLE_1")}
            <br />
            <span className="text-muted-foreground">
              {t("HOME.CODE.TITLE_2")}
            </span>
          </h2>
          <p className="max-w-md font-mono text-sm leading-relaxed text-muted-foreground">
            {t("HOME.CODE.DESCRIPTION")}
          </p>

          <div className="space-y-4 pt-4">
            <div className="group flex items-center gap-4 text-sm text-foreground">
              <div className="flex h-6 w-6 items-center justify-center rounded border border-border transition-colors group-hover:border-foreground/30">
                <Icon name="check" className="h-3 w-3 text-foreground" />
              </div>
              <span className="font-mono text-xs tracking-wide uppercase">
                {t("HOME.CODE.FEATURE_1")}
              </span>
            </div>
            <div className="group flex items-center gap-4 text-sm text-foreground">
              <div className="flex h-6 w-6 items-center justify-center rounded border border-border transition-colors group-hover:border-foreground/30">
                <Icon name="check" className="h-3 w-3 text-foreground" />
              </div>
              <span className="font-mono text-xs tracking-wide uppercase">
                {t("HOME.CODE.FEATURE_2")}
              </span>
            </div>
            <div className="group flex items-center gap-4 text-sm text-foreground">
              <div className="flex h-6 w-6 items-center justify-center rounded border border-border transition-colors group-hover:border-foreground/30">
                <Icon name="check" className="h-3 w-3 text-foreground" />
              </div>
              <span className="font-mono text-xs tracking-wide uppercase">
                {t("HOME.CODE.FEATURE_3")}
              </span>
            </div>
            <div className="group flex items-center gap-4 text-sm text-foreground">
              <div className="flex h-6 w-6 items-center justify-center rounded border border-border transition-colors group-hover:border-foreground/30">
                <Icon name="check" className="h-3 w-3 text-foreground" />
              </div>
              <span className="font-mono text-xs tracking-wide uppercase">
                {t("HOME.CODE.FEATURE_4")}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-center sm:gap-6">
            <Link
              href="/docs/integrations/claude-code"
              className="flex w-fit items-center gap-2 border-b border-foreground pb-1 font-mono text-xs font-bold tracking-widest text-foreground uppercase transition-colors hover:border-muted-foreground hover:text-muted-foreground"
            >
              {t("HOME.CODE.READ_DOCS")}
              <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/chat"
              className="flex w-fit items-center gap-2 border-b border-cyan-500/60 pb-1 font-mono text-xs font-bold tracking-widest text-cyan-700 uppercase transition-colors hover:border-cyan-400 hover:text-cyan-500 dark:text-cyan-400 dark:hover:text-cyan-300"
            >
              <Icon name="message-circle" className="h-3.5 w-3.5" />
              {t("HOME.CODE.NO_CODE_CHAT_LINK")}
            </Link>
          </div>
        </div>

        <div className="relative flex-1 pt-8 lg:pt-0">
          <CodeBlock
            language="bash"
            code={`curl -X POST ${env.apiUrl}/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -d '{
    "model": "${docs.anthropicModel}",
    "messages": [
      {"role": "user", "content": "Hello!"}
    ],
    "stream": true
  }'`}
          />
        </div>
      </div>
    </section>
  );
}
