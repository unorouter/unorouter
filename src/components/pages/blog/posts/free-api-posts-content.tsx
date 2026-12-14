import {
  FreeApiExample,
  FreeModelsLive,
} from "@/components/pages/blog/free-api-live";
import {
  type Chunks,
  PostSections,
} from "@/components/pages/blog/post-sections";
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

export function UnorouterVsOpenrouterContent() {
  return (
    <PostSections
      slug="unorouter-vs-openrouter"
      after={{ free: <FreeModelsLive />, migrate: <FreeApiExample /> }}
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
