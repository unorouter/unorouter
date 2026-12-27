import { standardPost } from "@/components/pages/blog/post-sections";
import { LaunchContent } from "@/components/pages/blog/posts/2026-04-17-launch-content";
import { AgentReadyContent } from "@/components/pages/blog/posts/2026-04-25-agent-ready-content";
import { ClaudeAuthenticityContent } from "@/components/pages/blog/posts/2026-04-26-claude-authenticity-content";
import { SixInputImageModelsContent } from "@/components/pages/blog/posts/2026-05-18-six-input-image-models-content";
import { DiscordCommunityContent } from "@/components/pages/blog/posts/2026-06-04-discord-community-content";
import { FreeModelsAggregatedContent } from "@/components/pages/blog/posts/2026-06-08-free-models-aggregated-content";
import { FeaturedOnContent } from "@/components/pages/blog/posts/2026-06-12-featured-on-content";
import { OpenSourceOpenrouterAlternativeContent } from "@/components/pages/blog/posts/2026-07-10-open-source-openrouter-alternative-content";
import { HowToConnectUnorouterToNevikaContent } from "@/components/pages/blog/posts/2026-08-01-how-to-connect-unorouter-to-nevika-content";
import { ServerTagCutsFreeModelWaitContent } from "@/components/pages/blog/posts/2026-08-19-server-tag-cuts-free-model-wait-content";
import { AiModelVerifierContent } from "@/components/pages/blog/posts/2026-09-03-ai-model-verifier-content";
import { SyncEngineStoryContent } from "@/components/pages/blog/posts/2026-11-30-sync-engine-story-content";
import { ConsentForFreeModelsContent } from "@/components/pages/blog/posts/2026-10-16-consent-for-free-models-content";
import { ConsentPerProviderContent } from "@/components/pages/blog/posts/2026-10-21-consent-per-provider-content";
import { PartnerProgramContent } from "@/components/pages/blog/posts/2026-12-18-partner-program-content";
import { BuildSeries001ResultsContent } from "@/components/pages/blog/posts/2026-12-19-build-series-001-results-content";
import { QronosJoinsPartnersContent } from "@/components/pages/blog/posts/2026-10-23-qronos-joins-partners-content";
import { CustomProviderImagesVideosContent } from "@/components/pages/blog/posts/2026-11-24-custom-provider-images-videos-content";
import { BestJanitorAiProxyContent } from "@/components/pages/blog/posts/best-janitor-ai-proxy-content";
import {
  ChutesFicouPagoContent,
  FreeAiApiContent,
  FreeClaudeApiContent,
  FreeDeepseekApiKeyContent,
  UnorouterVsOpenrouterContent,
} from "@/components/pages/blog/posts/free-api-posts-content";
import {
  BLOG_REGISTRY,
  blogServesLocale,
  type BlogSlug,
} from "@/i18n/registry";
import { APP_VALUES } from "@/lib/config/constants";
import type { BlogPost, FaqI18nKey, TldrI18nKey } from "@/lib/types";
import type { Locale, useTranslations } from "next-intl";
import type { ComponentType } from "react";

const CUSTOM_COMPONENTS: Partial<Record<BlogSlug, ComponentType>> = {
  "build-series-001-results": BuildSeries001ResultsContent,
  "partner-program": PartnerProgramContent,
  launch: LaunchContent,
  "agent-ready": AgentReadyContent,
  "claude-authenticity": ClaudeAuthenticityContent,
  "six-input-image-models": SixInputImageModelsContent,
  "discord-community": DiscordCommunityContent,
  "free-models-aggregated": FreeModelsAggregatedContent,
  "featured-on": FeaturedOnContent,
  "open-source-openrouter-alternative": OpenSourceOpenrouterAlternativeContent,
  "how-to-connect-unorouter-to-nevika": HowToConnectUnorouterToNevikaContent,
  "server-tag-cuts-free-model-wait": ServerTagCutsFreeModelWaitContent,
  "ai-model-verifier": AiModelVerifierContent,
  "consent-for-free-models": ConsentForFreeModelsContent,
  "consent-per-provider": ConsentPerProviderContent,
  "qronos-joins-partners": QronosJoinsPartnersContent,
  "custom-provider-images-videos": CustomProviderImagesVideosContent,
  "sync-engine-story": SyncEngineStoryContent,
  "best-janitor-ai-proxy": BestJanitorAiProxyContent,
  "free-ai-api": FreeAiApiContent,
  "free-deepseek-api-key": FreeDeepseekApiKeyContent,
  "free-claude-api": FreeClaudeApiContent,
  "unorouter-vs-openrouter": UnorouterVsOpenrouterContent,
  "chutes-ficou-pago-deepseek-gratis": ChutesFicouPagoContent,
};

const POSTS: BlogPost<BlogSlug>[] = BLOG_REGISTRY.map((entry) => ({
  slug: entry.slug,
  date: entry.date,
  tags: [...entry.tags],
  Component: CUSTOM_COMPONENTS[entry.slug] ?? standardPost(entry.slug),
  i18nKey: entry.i18nKey,
  category: entry.category,
  wordCount: entry.wordCount,
  headings: entry.headings,
  heroImage: "heroImage" in entry ? entry.heroImage : undefined,
  locales: "locales" in entry ? entry.locales : undefined,
}));

export function getAllPostsSorted(locale: Locale): BlogPost<BlogSlug>[] {
  // Build date, not the clock: the clock publishes a scheduled post mid-session.
  const today = process.env.NEXT_PUBLIC_BUILD_DATE ?? "";
  return [...POSTS]
    .filter((p) => p.date <= today && blogServesLocale(p, locale))
    .sort((a, b) => b.date.localeCompare(a.date));
}

const GEO_SLUGS = [
  "unorouter-vs-openrouter",
  "best-openrouter-alternatives-2026",
  "open-source-openrouter-alternative",
  "what-is-an-llm-gateway",
  "free-models-aggregated",
  "best-janitor-ai-proxy",
  "free-deepseek-api-key",
  "free-ai-api",
  "free-claude-api",
  "chutes-ficou-pago-deepseek-gratis",
  "como-pagar-com-pix",
] as const;
const GEO_POSTS: ReadonlySet<string> = new Set(GEO_SLUGS);

export function faqI18nKey(post: BlogPost): FaqI18nKey | null {
  if (!GEO_POSTS.has(post.slug)) return null;
  return post.i18nKey as FaqI18nKey;
}

export function tldrI18nKey(post: BlogPost): TldrI18nKey | null {
  if (!GEO_POSTS.has(post.slug)) return null;
  return post.i18nKey as TldrI18nKey;
}

export function getPost(slug: string): BlogPost<BlogSlug> | undefined {
  return POSTS.find((p) => p.slug === slug);
}

export function getAdjacentPosts(
  slug: string,
  locale: Locale,
): {
  prev: BlogPost<BlogSlug> | null;
  next: BlogPost<BlogSlug> | null;
} {
  const sorted = getAllPostsSorted(locale);
  const index = sorted.findIndex((p) => p.slug === slug);
  if (index === -1) return { prev: null, next: null };
  return {
    next: index > 0 ? sorted[index - 1] : null,
    prev: index < sorted.length - 1 ? sorted[index + 1] : null,
  };
}

// Pages that already rank pass readers on to posts on the same search intent.
const RELATED_OVERRIDES: Partial<Record<BlogSlug, BlogSlug[]>> = {
  "unorouter-vs-openrouter": [
    "free-ai-api",
    "best-openrouter-alternatives-2026",
    "open-source-openrouter-alternative",
  ],
  "free-models-aggregated": [
    "free-ai-api",
    "free-deepseek-api-key",
    "free-claude-api",
  ],
  launch: [
    "claude-authenticity",
    "ai-model-verifier",
    "where-your-requests-go",
  ],
  "featured-on": ["launch", "unorouter-vs-openrouter", "free-ai-api"],
  "discord-community": [
    "free-models-aggregated",
    "server-tag-cuts-free-model-wait",
    "qronos-joins-partners",
  ],
  "claude-authenticity": [
    "free-claude-api",
    "ai-model-verifier",
    "claude-opus-4-8-vs-4-6-vs-4-7-roleplay",
    "where-your-requests-go",
  ],
  "best-janitor-ai-proxy": [
    "chutes-ficou-pago-deepseek-gratis",
    "free-deepseek-api-key",
    "free-ai-api",
  ],
  "como-pagar-com-pix": [
    "chutes-ficou-pago-deepseek-gratis",
    "best-janitor-ai-proxy",
  ],
  "unorouter-vs-litellm": [
    "open-source-openrouter-alternative",
    "what-is-an-llm-gateway",
  ],
  "free-ai-api": [
    "free-deepseek-api-key",
    "free-claude-api",
    "unorouter-vs-openrouter",
  ],
  "free-deepseek-api-key": [
    "chutes-ficou-pago-deepseek-gratis",
    "free-ai-api",
    "free-claude-api",
    "best-janitor-ai-proxy",
  ],
  "free-claude-api": [
    "free-ai-api",
    "one-api-key-for-claude-code-and-roleplay",
    "claude-authenticity",
  ],
  "best-openrouter-alternatives-2026": [
    "unorouter-vs-openrouter",
    "open-source-openrouter-alternative",
    "free-ai-api",
  ],
};

const GUIDE_RELATED_POSTS: Partial<Record<string, BlogSlug[]>> = {
  "janitor-ai": [
    "chutes-ficou-pago-deepseek-gratis",
    "como-pagar-com-pix",
    "best-janitor-ai-proxy",
    "free-deepseek-api-key",
  ],
  sillytavern: ["how-to-connect-any-llm-to-sillytavern"],
  tauritavern: ["how-to-connect-any-llm-to-sillytavern"],
  chub: ["chutes-ficou-pago-deepseek-gratis", "best-janitor-ai-proxy"],
  nevika: ["how-to-connect-unorouter-to-nevika"],
  librechat: ["free-ai-api"],
  "open-webui": ["free-ai-api"],
  anythingllm: ["free-ai-api", "what-is-an-llm-gateway"],
  chatbox: ["free-ai-api", "free-deepseek-api-key"],
  lobechat: ["free-ai-api", "free-deepseek-api-key"],
  "page-assist": ["free-ai-api"],
  "big-agi": ["free-ai-api"],
  "cherry-studio": ["free-ai-api", "free-deepseek-api-key"],
  typingmind: ["free-ai-api"],
  boltai: ["free-ai-api"],
  opencode: [
    "free-deepseek-api-key",
    "one-api-key-for-claude-code-and-roleplay",
  ],
  "deepseek-harness": ["free-deepseek-api-key"],
  "kilo-code": ["free-deepseek-api-key"],
  cline: ["free-deepseek-api-key"],
  "roo-code": ["free-deepseek-api-key"],
  "continue-dev": ["free-deepseek-api-key"],
  aider: ["free-deepseek-api-key"],
  zed: ["free-deepseek-api-key"],
  codex: ["one-api-key-for-claude-code-and-roleplay"],
  "claude-code": [
    "free-claude-api",
    "one-api-key-for-claude-code-and-roleplay",
  ],
  "gemini-cli": ["free-ai-api"],
  hermes: ["free-ai-api"],
  openclaw: ["free-ai-api"],
};

function published(
  slugs: BlogSlug[] | undefined,
  locale: Locale,
): BlogPost<BlogSlug>[] {
  const visible = new Set(getAllPostsSorted(locale).map((p) => p.slug));
  return (slugs ?? [])
    .filter((s) => visible.has(s))
    .map((s) => getPost(s))
    .filter((p): p is BlogPost<BlogSlug> => p !== undefined);
}

export function getGuideRelatedPosts(
  guideSlug: string,
  locale: Locale,
): BlogPost<BlogSlug>[] {
  return published(GUIDE_RELATED_POSTS[guideSlug], locale);
}

export function getRelatedPosts(
  slug: string,
  locale: Locale,
  limit = 3,
): BlogPost<BlogSlug>[] {
  const current = getPost(slug);
  if (!current) return [];
  const pinned = published(RELATED_OVERRIDES[current.slug], locale);
  const pinnedSlugs = new Set(pinned.map((p) => p.slug));
  const others = POSTS.filter(
    (p) =>
      p.slug !== slug &&
      !pinnedSlugs.has(p.slug) &&
      blogServesLocale(p, locale),
  );

  const sameCategory = others.filter((p) => p.category === current.category);
  const byTag = others.filter(
    (p) =>
      p.category !== current.category &&
      p.tags.some((t) => current.tags.includes(t)),
  );

  const fill = [...sameCategory, ...byTag].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  return [...pinned, ...fill].slice(0, limit);
}

export function translated(
  t: ReturnType<typeof useTranslations<never>>,
  post: BlogPost,
) {
  const description = t(`${post.i18nKey}.DESCRIPTION`, APP_VALUES);
  return {
    title: t(`${post.i18nKey}.TITLE`, APP_VALUES),
    // The h1 can run long; the search result title gets a short one.
    metaTitle: t(`${post.i18nKey}.META_TITLE`, APP_VALUES),
    description,
    // The on-page summary can run long; the search snippet gets a short one.
    metaDescription: t.has(`${post.i18nKey}.META_DESCRIPTION`)
      ? t(`${post.i18nKey}.META_DESCRIPTION`, APP_VALUES)
      : description,
    author: t(`${post.i18nKey}.AUTHOR`, APP_VALUES),
  };
}
