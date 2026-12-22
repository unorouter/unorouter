import type { rpc } from "@/lib/rpc";
import type { EdenQuery } from "@/lib/types/eden";
import type { SecurityScope } from "@/lib/api/typebox/settings";

export const queryKeys = {
  auth: () => ["auth"] as const,
  sessionExpired: () => ["session-expired"] as const,
  sessionRenew: () => ["session-renew"] as const,
  status: () => ["status"] as const,
  twoFAStatus: () => ["2fa-status"] as const,
  passkeyStatus: () => ["passkey-status"] as const,
  providerConsents: () => ["provider-consents"] as const,
  providerConsentsForModel: (model: string) =>
    ["provider-consents", model] as const,
  ownPurposeObjection: () => ["own-purpose-objection"] as const,
  termsAcceptance: () => ["terms-acceptance"] as const,
  consentModels: () => ["consent-models"] as const,
  verificationMethods: (scope: SecurityScope) =>
    ["verification-methods", scope] as const,

  dashboardQuota: (
    params?: EdenQuery<typeof rpc.api.billing.dashboard.quota>,
  ) => ["dashboard-quota", params] as const,
  dashboardFlow: (params?: EdenQuery<typeof rpc.api.billing.dashboard.flow>) =>
    ["dashboard-flow", params] as const,
  checkinStatus: () => ["checkin-status"] as const,
  wrapped: (params?: EdenQuery<typeof rpc.api.billing.dashboard.wrapped>) =>
    ["wrapped", params] as const,

  tokens: (params?: EdenQuery<typeof rpc.api.billing.token.search>) =>
    ["tokens", params] as const,
  bestKey: () => ["best-key"] as const,
  userGroups: () => ["user-groups"] as const,

  topUpInfo: () => ["topup-info"] as const,
  subscriptionSelf: () => ["subscription-self"] as const,
  billingPlans: () => ["billing-plans"] as const,
  subscriptionPlans: () => ["subscription-plans"] as const,

  topUpHistory: (
    params?: EdenQuery<typeof rpc.api.billing.core.transactions.topups>,
  ) => ["topup-history", params] as const,
  subscriptionOrders: (
    params?: EdenQuery<typeof rpc.api.billing.core.transactions.orders>,
  ) => ["subscription-orders", params] as const,

  affiliateCommissions: (
    params?: EdenQuery<typeof rpc.api.billing.affiliate.commissions>,
  ) => ["affiliate-commissions", params] as const,
  affiliateInvitees: (
    params?: EdenQuery<typeof rpc.api.billing.affiliate.invitees>,
  ) => ["affiliate-invitees", params] as const,

  partnerGiftCards: (
    params?: EdenQuery<typeof rpc.api.billing.partner.redemption>,
  ) => ["partner-gift-cards", params] as const,

  usageLogs: (params?: EdenQuery<typeof rpc.api.ops.logs>) =>
    ["usage-logs", params] as const,
  usageLogsStat: (params?: EdenQuery<typeof rpc.api.ops.logs.stat>) =>
    ["usage-logs-stat", params] as const,
  usageLogsPerf: (hours: number) => ["usage-logs-perf", hours] as const,
  taskLogs: (params?: EdenQuery<typeof rpc.api.ops.logs.task>) =>
    ["task-logs", params] as const,

  conversations: (keyword?: string) => ["conversations", keyword] as const,
  webSearchStatus: () => ["web-search-status"] as const,
  chatGroups: () => ["chat-groups"] as const,
  chatMeta: (id: string) => ["chat-meta", id] as const,
  chatMessages: (id: string) => ["chat-messages", id] as const,
  chatSettings: (id: string) => ["chat-settings", id] as const,
  chatBindings: (id: string) => ["chat-bindings", id] as const,
  taskStatus: (taskId: string) => ["task-status", taskId] as const,
  customVideoStatus: (taskId: string) =>
    ["custom-video-status", taskId] as const,

  media: (id: string) => ["media", id] as const,
  mediaNone: () => ["media", "none"] as const,

  characters: () => ["characters"] as const,
  character: (id: string) => ["character", id] as const,
  personas: () => ["personas"] as const,
  persona: (id: string) => ["persona", id] as const,
  lorebooks: () => ["lorebooks"] as const,
  lorebook: (id: string) => ["lorebook", id] as const,
  presets: () => ["sampling-presets"] as const,
  preset: (id: string) => ["sampling-preset", id] as const,
  cards: () => ["rp-cards"] as const,
  card: (id: string) => ["rp-card", id] as const,
  customProviders: () => ["custom-providers"] as const,
  customProvider: (id: string) => ["custom-providers", id] as const,
  storagePersisted: () => ["storage-persisted"] as const,
  backupReminder: () => ["backup-reminder"] as const,
  autoBackup: () => ["auto-backup"] as const,
  customProviderCatalog: (baseUrl: string, proxy: boolean) =>
    ["custom-provider-catalog", baseUrl, proxy] as const,
  jsPlugins: () => ["js-plugins"] as const,
  assistantChats: () => ["assistant-chats"] as const,
  jsPlugin: (id: string) => ["js-plugins", id] as const,
  voiceSettings: () => ["voice-settings"] as const,
  voicePresets: () => ["voice-presets"] as const,
  fishVoices: (q: string, lang: string) => ["fish-voices", q, lang] as const,

  imageSessionLists: () => ["image-sessions"] as const,
  imageSession: (id: string) => ["image-session", id] as const,
  imageSnapshot: (id: string) => ["image-snapshot", id] as const,
  checkpointSearch: (q: string) => ["checkpoint-search", q] as const,
  savedImageModels: () => ["saved-image-models"] as const,
  imagePresets: () => ["image-presets"] as const,
  savedThemes: () => ["saved-themes"] as const,
  loraCatalog: (params?: unknown) => ["lora-catalog", params] as const,
  civitaiLoraVersions: (q: string) => ["civitai-lora-versions", q] as const,

  requestLog: (msgId: string) => ["request-log", msgId] as const,
  requestLogList: (convId: string | null) =>
    ["request-log-list", convId] as const,

  pricingBrowse: () => ["pricing", "browse"] as const,
  pricingCounts: () => ["pricing", "counts"] as const,
  pricingVendors: () => ["pricing", "vendors"] as const,
  pricingImageModels: () => ["pricing", "image-models"] as const,
  pricingTaskImageModels: () => ["pricing", "task-image-models"] as const,
  pricingVendor: (name: string) => ["pricing", "vendor", name] as const,
  pricingModel: (name: string) => ["pricing", "model", name] as const,
  pricingModelGroups: (name: string) =>
    ["pricing", "model-groups", name] as const,
  pricingCatalog: () => ["pricing", "catalog"] as const,
  searchIndex: (locale: string) => ["search-index", locale] as const,
  searchResults: (locale: string, query: string) =>
    ["search-index", "results", locale, query] as const,
  statsHistory: () => ["stats-history"] as const,

  rankings: (period?: string) => ["rankings", period] as const,

  modelTests: () => ["model-tests"] as const,
  modelTestHistoryProviders: () => ["model-tests", "providers"] as const,
  modelTestHistoryModels: (host: string) =>
    ["model-tests", "models", host] as const,
  modelTestHistoryModelTests: (host: string, model: string) =>
    ["model-tests", "model-tests", host, model] as const,
  modelTesterRankings: (page: number, pageSize: number) =>
    ["model-tester-rankings", page, pageSize] as const,
  modelTesterStats: () => ["model-tester-stats"] as const,
  modelTesterProviderDetail: (host: string) =>
    ["model-tester-provider", host] as const,
  modelTesterRankingDetail: (host: string, model: string) =>
    ["model-tester-ranking", host, model] as const,
  modelTesterPublishedTest: (id: string) =>
    ["model-tester-published-test", id] as const,

  perfMetricsSummary: (hours: number) =>
    ["perf-metrics", "summary", hours] as const,
  perfMetrics: (modelName: string, hours: number) =>
    ["perf-metrics", modelName, hours] as const,

  benchmarks: (modelName: string) => ["benchmarks", modelName] as const,

  modelRanking: (modelName: string, period: string) =>
    ["model-ranking", modelName, period] as const,

  priceHistory: (modelName: string) => ["price-history", modelName] as const,
  priceDrops: () => ["price-history", "drops"] as const,

  blogComments: (slug: string, sort: string) =>
    ["blog", "comments", slug, sort] as const,
  blogCommentsAll: (slug: string) => ["blog", "comments", slug] as const,
  blogPostStats: (slug: string) => ["blog", "stats", slug] as const,
  blogStatsSummary: () => ["blog", "stats-summary"] as const,

  modelStatusPage: (bucket: string, hours: number) =>
    ["model-status", "page", bucket, hours] as const,
  modelStatusComponents: () => ["model-status", "components"] as const,
  modelStatusBuckets: (model: string, bucket: string, hours: number) =>
    ["model-status", "buckets", model, bucket, hours] as const,
};
