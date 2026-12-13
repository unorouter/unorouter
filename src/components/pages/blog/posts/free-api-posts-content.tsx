import {
  FreeApiExample,
  FreeModelsLive,
} from "@/components/pages/blog/free-api-live";
import { PostSections } from "@/components/pages/blog/post-sections";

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
