import {
  FreeApiExample,
  FreeModelsLive,
} from "@/components/pages/blog/free-api-live";
import {
  type Chunks,
  LINK_CHUNKS,
  PostSections,
} from "@/components/pages/blog/post-sections";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

const DEEPSEEK = /deepseek/i;
const CLAUDE = /claude/i;

export function FreeAiApiContent() {
  return (
    <PostSections
      slug="free-ai-api"
      after={{ what: <FreeModelsLive />, start: <FreeApiExample /> }}
    />
  );
}

export function FreeDeepseekApiKeyContent() {
  return (
    <PostSections
      slug="free-deepseek-api-key"
      after={{
        free: <FreeModelsLive match={DEEPSEEK} />,
        call: <FreeApiExample match={DEEPSEEK} />,
      }}
    />
  );
}

export function FreeClaudeApiContent() {
  return (
    <PostSections
      slug="free-claude-api"
      after={{
        free: <FreeModelsLive match={CLAUDE} />,
        call: <FreeApiExample match={CLAUDE} />,
      }}
    />
  );
}

const OPENROUTER_PRICE_ROWS = [
  { model: "gpt-6.3-astra", ours: "0.23 / 1.17", openrouter: "8.00 / 40.00" },
  { model: "gpt-6.2-sol", ours: "0.046 / 0.23", openrouter: "2.00 / 10.00" },
  {
    model: "gemini-4-hydrogen",
    ours: "0.30 / 1.50",
    openrouter: "1.50 / 7.50",
  },
  { model: "glm-5.4", ours: "0.17 / 0.53", openrouter: "1.40 / 4.40" },
  {
    model: "deepseek-v4.1-flash-1214",
    ours: "0.011 / 0.037",
    openrouter: "0.02 / 0.10",
  },
];

async function OpenrouterPriceTable() {
  const t = await getTranslations();
  const unit = `${t("BLOG.POSTS.UNOROUTER_VS_OPENROUTER.TABLE_IN")} / ${t("BLOG.POSTS.UNOROUTER_VS_OPENROUTER.TABLE_OUT")}`;
  return (
    <>
      <div className="not-prose my-6">
        <Table>
          <TableCaption className="whitespace-normal">
            {t("BLOG.POSTS.UNOROUTER_VS_OPENROUTER.TABLE_CAPTION", APP_VALUES)}
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="px-1 text-start whitespace-normal">
                {t("BLOG.POSTS.UNOROUTER_VS_OPENROUTER.TABLE_MODEL")}
              </TableHead>
              {[
                t("BLOG.POSTS.UNOROUTER_VS_OPENROUTER.TABLE_OURS", APP_VALUES),
                t("BLOG.POSTS.UNOROUTER_VS_OPENROUTER.TABLE_OR"),
              ].map((label) => (
                <TableHead
                  key={label}
                  className="px-1 py-2 text-end whitespace-normal"
                >
                  {label}
                  <span className="block text-xs font-normal">{unit}</span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {OPENROUTER_PRICE_ROWS.map((row) => (
              <TableRow key={row.model}>
                <TableCell className="px-1 font-mono text-xs whitespace-normal">
                  {row.model}
                </TableCell>
                {[row.ours, row.openrouter].map((price) => (
                  <TableCell
                    key={price}
                    dir="ltr"
                    className="px-1 text-end text-xs tabular-nums sm:text-sm"
                  >
                    {price}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p>
        {t.rich("BLOG.POSTS.UNOROUTER_VS_OPENROUTER.P_PRICE_NOTE", {
          ...APP_VALUES,
          ...LINK_CHUNKS,
        })}
      </p>
    </>
  );
}

export function UnorouterVsOpenrouterContent() {
  return (
    <PostSections
      slug="unorouter-vs-openrouter"
      after={{ price: <OpenrouterPriceTable />, free: <FreeModelsLive /> }}
    />
  );
}

function external(href: string) {
  return function ExternalLink(chunks: ReactNode) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {chunks}
      </a>
    );
  };
}

const CHUTES_CHUNKS: Chunks = {
  chutes_news: external(
    "https://chutes.ai/news/community-announcement-february",
  ),
  chutes_pricing: external("https://chutes.ai/pricing"),
  openrouter_limits: external(
    "https://openrouter.ai/docs/api/reference/limits",
  ),
  ai_studio: external("https://aistudio.google.com/docs/pricing"),
};

export function ChutesFicouPagoContent() {
  return (
    <PostSections
      slug="chutes-ficou-pago-deepseek-gratis"
      chunks={CHUTES_CHUNKS}
      after={{ "deepseek-gratis": <FreeModelsLive match={DEEPSEEK} /> }}
    />
  );
}
