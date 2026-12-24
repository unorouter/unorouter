import { Callout } from "@/components/elements/content/callout";
import { CodeBlock } from "@/components/elements/code/code-block";
import { GetStartedButton } from "@/components/elements/brand/get-started-link";
import { PageHeader } from "@/components/elements/content/page-header";
import { TOCLayout } from "@/components/layout/docs/toc";
import { createTOC } from "@/components/layout/docs/toc-utils";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { APP_VALUES, msg } from "@/lib/config/constants";
import { getDocsApiKey } from "@/lib/api/page-data";
import Claude from "@lobehub/icons/es/Claude";
import { getTranslations } from "next-intl/server";
import { CCSwitchSetup } from "../cc-switch/cc-switch-setup";
import { OSCodeBlock } from "../../os/os-code-block";
import { buildOSVariants, envVarCode } from "../../os/os-code-helpers";
import { OS } from "@/lib/types/enums";
import { OSTabs } from "../../os/os-tabs";

export async function ClaudeCodeContent() {
  const t = await getTranslations();
  const docs = await getDocsApiKey();

  const toc = createTOC(
    [
      { title: t("DOCS.CLAUDE_CODE.TOC_FEATURES"), url: "#features", depth: 2 },
      {
        title: t("DOCS.SETUP.TITLE"),
        url: "#cc-switch-setup",
        depth: 2,
      },
      {
        title: t("DOCS.CLAUDE_CODE.TOC_CONFIG"),
        url: "#ai-model-configuration",
        depth: 2,
      },
      {
        title: t("DOCS.CLAUDE_CODE.TOC_DESKTOP"),
        url: "#desktop-app",
        depth: 2,
      },
    ],
    t("DOCS.TOC_TITLE"),
  );

  const features = [
    {
      titleKey: msg("DOCS.CLAUDE_CODE.FEATURE_AGENTIC_TITLE"),
      descKey: msg("DOCS.CLAUDE_CODE.FEATURE_AGENTIC_DESC"),
    },
    {
      titleKey: msg("DOCS.CLAUDE_CODE.FEATURE_CODEBASE_TITLE"),
      descKey: msg("DOCS.CLAUDE_CODE.FEATURE_CODEBASE_DESC"),
    },
    {
      titleKey: msg("DOCS.CLAUDE_CODE.FEATURE_TERMINAL_TITLE"),
      descKey: msg("DOCS.CLAUDE_CODE.FEATURE_TERMINAL_DESC"),
    },
    {
      titleKey: msg("DOCS.CLAUDE_CODE.FEATURE_GIT_TITLE"),
      descKey: msg("DOCS.CLAUDE_CODE.FEATURE_GIT_DESC"),
    },
    {
      titleKey: msg("DOCS.CLAUDE_CODE.FEATURE_MCP_TITLE"),
      descKey: msg("DOCS.CLAUDE_CODE.FEATURE_MCP_DESC"),
    },
    {
      titleKey: msg("DOCS.CLAUDE_CODE.FEATURE_MULTIMODEL_TITLE"),
      descKey: msg("DOCS.CLAUDE_CODE.FEATURE_MULTIMODEL_DESC"),
    },
    {
      titleKey: msg("DOCS.CLAUDE_CODE.FEATURE_THINKING_TITLE"),
      descKey: msg("DOCS.CLAUDE_CODE.FEATURE_THINKING_DESC"),
    },
    {
      titleKey: msg("DOCS.CLAUDE_CODE.FEATURE_INPUT_TITLE"),
      descKey: msg("DOCS.CLAUDE_CODE.FEATURE_INPUT_DESC"),
    },
    {
      titleKey: msg("DOCS.CLAUDE_CODE.FEATURE_SAFE_TITLE"),
      descKey: msg("DOCS.CLAUDE_CODE.FEATURE_SAFE_DESC"),
    },
  ];

  const windowsInstall = (
    <div className="mt-6 space-y-6">
      <div>
        <h4 className="mb-2 text-lg font-medium">
          {t("DOCS.CLAUDE_CODE.WIN_STEP1_TITLE")}
        </h4>
        <p className="mb-3 text-sm text-muted-foreground">
          {t.rich("DOCS.CLAUDE_CODE.WIN_STEP1_DESC", {
            link: (chunks) => (
              <a
                href="https://nodejs.org"
                target="_blank"
                className="text-primary underline"
              >
                {chunks}
              </a>
            ),
          })}
        </p>
      </div>
      <div>
        <h4 className="mb-2 text-lg font-medium">
          {t("DOCS.CLAUDE_CODE.WIN_STEP2_TITLE")}
        </h4>
        <p className="mb-3 text-sm text-muted-foreground">
          {t.rich("DOCS.CLAUDE_CODE.WIN_STEP2_DESC", {
            link: (chunks) => (
              <a
                href="https://git-scm.com/downloads/win"
                target="_blank"
                className="text-primary underline"
              >
                {chunks}
              </a>
            ),
          })}
        </p>
      </div>
      <div>
        <h4 className="mb-2 text-lg font-medium">
          {t("DOCS.CLAUDE_CODE.WIN_STEP3_TITLE")}
        </h4>
        <CodeBlock
          language="bash"
          code="npm install -g @anthropic-ai/claude-code --allow-scripts=@anthropic-ai/claude-code"
        />
      </div>
    </div>
  );

  const macosInstall = (
    <div className="mt-6 space-y-6">
      <div>
        <h4 className="mb-2 text-lg font-medium">
          {t("DOCS.CLAUDE_CODE.MAC_STEP1_TITLE")}
        </h4>
        <p className="mb-3 text-sm text-muted-foreground">
          {t.rich("DOCS.CLAUDE_CODE.MAC_STEP1_DESC", {
            link: (chunks) => (
              <a
                href="https://brew.sh"
                target="_blank"
                className="text-primary underline"
              >
                {chunks}
              </a>
            ),
          })}
        </p>
        <CodeBlock
          language="bash"
          code={`brew install node
npm install -g @anthropic-ai/claude-code --allow-scripts=@anthropic-ai/claude-code`}
        />
      </div>

      <Callout
        type="warn"
        title={t("DOCS.CLAUDE_CODE.MAC_ISSUE_PERMISSION_TITLE")}
      >
        <p>
          {t("DOCS.CLAUDE_CODE.MAC_ISSUE_PERMISSION_DESC", {
            code: "EACCES",
          })}
        </p>
        <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">
          {`mkdir -p ~/.npm-global
npm config set prefix '~/.npm-global'
echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.zshrc
source ~/.zshrc`}
        </pre>
      </Callout>
    </div>
  );

  const linuxInstall = (
    <div className="mt-6 space-y-6">
      <div>
        <h4 className="mb-2 text-lg font-medium">
          {t("DOCS.CLAUDE_CODE.LINUX_STEP1_TITLE")}
        </h4>
        <CodeBlock
          language="bash"
          code={`# Via nvm (recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash
. "$HOME/.nvm/nvm.sh"
nvm install --lts

# Or via package manager (Ubuntu/Debian)
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Claude Code
npm install -g @anthropic-ai/claude-code --allow-scripts=@anthropic-ai/claude-code`}
        />
      </div>

      <Callout
        type="warn"
        title={t("DOCS.CLAUDE_CODE.MAC_ISSUE_PERMISSION_TITLE")}
      >
        <p>
          {t("DOCS.CLAUDE_CODE.MAC_ISSUE_PERMISSION_DESC", {
            code: "EACCES",
          })}
        </p>
        <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">
          {`mkdir -p ~/.npm-global
npm config set prefix '~/.npm-global'
echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.bashrc
source ~/.bashrc`}
        </pre>
      </Callout>
    </div>
  );

  const configCode = `{
  "env": {
    "ANTHROPIC_BASE_URL": "${docs.apiUrl}",
    "ANTHROPIC_AUTH_TOKEN": "${docs.placeholder}",
    "CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS": "1",
    "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1"
  }
}`;

  const envVars = {
    ANTHROPIC_BASE_URL: docs.apiUrl,
    ANTHROPIC_AUTH_TOKEN: docs.placeholder,
    CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS: "1",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  };

  const configVariants = await buildOSVariants({
    windows: {
      code: configCode,
      language: "json",
      label: "%USERPROFILE%\\.claude\\settings.json",
    },
    macos: {
      code: configCode,
      language: "json",
      label: "~/.claude/settings.json",
    },
    linux: {
      code: configCode,
      language: "json",
      label: "~/.claude/settings.json",
    },
  });

  const envVariants = await buildOSVariants({
    windows: {
      code: envVarCode(envVars, OS.WINDOWS),
      language: "powershell",
    },
    macos: {
      code: envVarCode(envVars, OS.MACOS),
      language: "bash",
      label: "~/.zshrc",
    },
    linux: {
      code: envVarCode(envVars, OS.LINUX),
      language: "bash",
      label: "~/.bashrc",
    },
  });

  return (
    <TOCLayout toc={toc}>
      <div className="mx-auto max-w-3xl px-6 py-16">
        <PageHeader
          badge={t("DOCS.CLAUDE_CODE.BADGE")}
          badgeIconComponent={Claude}
          title={t("DOCS.CLAUDE_CODE.TITLE")}
          subtitle={t("DOCS.CLAUDE_CODE.SUBTITLE", APP_VALUES)}
        />

        <Callout type="info" title={t("DOCS.CLAUDE_CODE.ABOUT_TITLE")}>
          <p>
            {t.rich("DOCS.CLAUDE_CODE.ABOUT_DESC", {
              link: (chunks) => (
                <a
                  href="https://code.claude.com/docs/en/overview"
                  target="_blank"
                  className="text-primary underline"
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
        </Callout>

        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold" id="features">
            {t("DOCS.CLAUDE_CODE.FEATURES_TITLE")}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border-border text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground">
                    {t("DOCS.CLAUDE_CODE.FEATURES_COL_FEATURE")}
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground">
                    {t("DOCS.CLAUDE_CODE.FEATURES_COL_DESCRIPTION")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {features.map((f) => (
                  <tr key={f.titleKey}>
                    <td className="px-4 py-3 font-medium">{t(f.titleKey)}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {t(f.descKey, APP_VALUES)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <CCSwitchSetup
          app="claude"
          endpoint={docs.apiUrl}
          cliCodeBlock={
            <CodeBlock language="bash" code="cc-switch provider add" />
          }
        />

        <section className="mt-12">
          <h2
            className="mb-4 text-2xl font-semibold"
            id="ai-model-configuration"
          >
            {t("DOCS.CLAUDE_CODE.CONFIG_TITLE")}
          </h2>
          <p className="mb-6 text-sm text-muted-foreground">
            {t("DOCS.CLAUDE_CODE.CONFIG_DESC", APP_VALUES)}
          </p>

          <h3 className="mb-2 text-lg font-medium">
            {t("DOCS.CLAUDE_CODE.INSTALLATION_TITLE")}
          </h3>
          <OSTabs
            windowsContent={windowsInstall}
            macosContent={macosInstall}
            linuxContent={linuxInstall}
          />

          <h3 className="mt-10 mb-2 text-lg font-medium">
            {t("DOCS.CONFIG.FILE_LABEL")}
          </h3>
          <p className="mb-3 text-sm text-muted-foreground">
            {t("DOCS.CONFIG.FILE_DESC")}
          </p>
          <OSCodeBlock
            variants={configVariants}
            placeholder={docs.placeholder}
          />

          <h3 className="mt-8 mb-2 text-lg font-medium">
            {t("DOCS.CONFIG.ENV_LABEL")}
          </h3>
          <p className="mb-3 text-sm text-muted-foreground">
            {t("DOCS.CONFIG.ENV_DESC")}
          </p>
          <OSCodeBlock variants={envVariants} placeholder={docs.placeholder} />
        </section>

        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold" id="desktop-app">
            {t("DOCS.CLAUDE_CODE.DESKTOP_TITLE")}
          </h2>
          <p className="mb-6 text-sm text-muted-foreground">
            {t("DOCS.CLAUDE_CODE.DESKTOP_DESC")}
          </p>
          <ol className="list-decimal space-y-3 pl-5 text-sm text-muted-foreground">
            <li>{t("DOCS.CLAUDE_CODE.DESKTOP_STEP_1")}</li>
            <li>{t("DOCS.CLAUDE_CODE.DESKTOP_STEP_2")}</li>
            <li>
              {t("DOCS.CLAUDE_CODE.DESKTOP_STEP_3", {
                ...APP_VALUES,
                url: docs.apiUrl,
              })}
            </li>
            <li>{t("DOCS.CLAUDE_CODE.DESKTOP_STEP_4", APP_VALUES)}</li>
          </ol>
          <Callout
            type="info"
            title={t("DOCS.CLAUDE_CODE.DESKTOP_MODELS_TITLE")}
          >
            <p>{t("DOCS.CLAUDE_CODE.DESKTOP_MODELS_DESC")}</p>
          </Callout>
        </section>

        <section className="mt-16 border-t border-border pt-12 text-center">
          <h2 className="text-2xl font-semibold">
            {t("DOCS.CLAUDE_CODE.CTA_TITLE")}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {t("DOCS.CLAUDE_CODE.CTA_DESC", APP_VALUES)}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <GetStartedButton
              translationKey="DOCS.CLAUDE_CODE.CTA_SIGNUP"
              authedTranslationKey="DOCS.CLAUDE_CODE.CTA_DASHBOARD"
            />
            <Button
              nativeButton={false}
              variant="outline"
              render={<Link href="/models" />}
            >
              {t("DOCS.CLAUDE_CODE.CTA_MODELS")}
            </Button>
          </div>
        </section>
      </div>
    </TOCLayout>
  );
}
