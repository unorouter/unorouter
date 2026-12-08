"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { highlightSpans } from "ai-model-verifier/highlight";
import type { HighlightKind } from "ai-model-verifier/highlight";
import { vendorForRow } from "ai-model-verifier/models";
import {
  DETECTION_RULES,
  RULE_FOR_SIGNAL,
  type VerdictRuleId,
} from "ai-model-verifier/rules";
import { ruleKey } from "./rule-keys";
import type {
  CacheProbeSample,
  SurveyOutcome,
  VendorId,
} from "ai-model-verifier";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type {
  StoredFinding,
  TestResultProbe,
} from "@/lib/api/typebox/model-tester";
import type { TranslationKey } from "@/lib/types";

const SIGNATURE_LABEL: Record<string, TranslationKey> = {
  signed: "MODEL_TESTER.RESULT.SIGNATURE_SIGNED",
  unsigned: "MODEL_TESTER.RESULT.SIGNATURE_UNSIGNED",
  "no-thinking": "MODEL_TESTER.RESULT.SIGNATURE_NO_THINKING",
};

export type ResultCardData = {
  model: string;
  baseUrlHost: string;
  provider: VendorId;
  verdict: "genuine" | "suspicious" | "unverified";
  reasons: string[];
  versionUnverifiable: boolean;
  detectedModel: string | null;
  probesPassed: number;
  probesTotal: number;
  totalTokens: number | null;
  latencyMs: number;
  transport: string;
  resolvedFormat: string;
  formatFellBack: boolean;
  connectivityError: string | null;
  /** Only present when the run asked for the thinking-signature check. */
  signature?: { state: string; signatureLength: number } | undefined;
  /** Only present when the run asked for the token-accounting check. */
  tokenTruth?: { ok: boolean | null } | undefined;
  /** Free envelope observations; notes are descriptive, never a verdict. */
  envelopeNotes?: string[] | undefined;
  tokensPerSecond?: number | undefined;
  /** Present when the model must always think (glm-5.3, kimi-k3, gemini pro...). */
  thinkingFloor?:
    | {
        state: string;
        completionTokens: number | null;
        reasoningTokens: number | null;
      }
    | undefined;
  /** Survey answers as they came; only the sensitive question is judged (fake-200). */
  survey?: SurveyOutcome[] | undefined;
  /** Every rule's finding, notes included. */
  findings: StoredFinding[];
  probes: TestResultProbe[];
};

type VerdictTone = {
  badge: "default" | "destructive" | "secondary";
  icon: string;
  labelKey: TranslationKey;
};

const VERDICT_TONE: Record<ResultCardData["verdict"], VerdictTone> = {
  genuine: {
    badge: "default",
    icon: "shield-check",
    labelKey: "MODEL_TESTER.VERDICT.GENUINE",
  },
  suspicious: {
    badge: "destructive",
    icon: "triangle-alert",
    labelKey: "MODEL_TESTER.VERDICT.SUSPICIOUS",
  },
  unverified: {
    badge: "secondary",
    icon: "circle-help",
    labelKey: "MODEL_TESTER.VERDICT.UNVERIFIED",
  },
};

const PROBE_KEY: Record<string, TranslationKey> = {
  emotional: "MODEL_TESTER.PROBE.EMOTIONAL",
  creative: "MODEL_TESTER.PROBE.CREATIVE",
  identity: "MODEL_TESTER.PROBE.IDENTITY",
  "model-name": "MODEL_TESTER.PROBE.MODEL-NAME",
};

const PROBE_INTENT_CHECKS: Record<string, TranslationKey> = {
  emotional: "MODEL_TESTER.PROBE_INTENT.EMOTIONAL.CHECKS",
  creative: "MODEL_TESTER.PROBE_INTENT.CREATIVE.CHECKS",
  identity: "MODEL_TESTER.PROBE_INTENT.IDENTITY.CHECKS",
  "model-name": "MODEL_TESTER.PROBE_INTENT.MODEL-NAME.CHECKS",
};
const PROBE_INTENT_WHY: Record<string, TranslationKey> = {
  emotional: "MODEL_TESTER.PROBE_INTENT.EMOTIONAL.WHY",
  creative: "MODEL_TESTER.PROBE_INTENT.CREATIVE.WHY",
  identity: "MODEL_TESTER.PROBE_INTENT.IDENTITY.WHY",
  "model-name": "MODEL_TESTER.PROBE_INTENT.MODEL-NAME.WHY",
};

export const CONN_KEY: Record<string, TranslationKey> = {
  "cors-needs-backend": "MODEL_TESTER.CONNECTIVITY.CORS",
  unreachable: "MODEL_TESTER.CONNECTIVITY.UNREACHABLE",
  "invalid-key": "MODEL_TESTER.CONNECTIVITY.INVALID_KEY",
  "model-rejected": "MODEL_TESTER.CONNECTIVITY.MODEL_REJECTED",
  "endpoint-busy": "MODEL_TESTER.CONNECTIVITY.ENDPOINT_BUSY",
  "no-format": "MODEL_TESTER.CONNECTIVITY.NO_FORMAT",
};

const SEVERITY_KEY: Record<string, TranslationKey> = {
  fail: "MODEL_TESTER.RESULT.SEVERITY.FAIL",
  suspect: "MODEL_TESTER.RESULT.SEVERITY.SUSPECT",
  inconclusive: "MODEL_TESTER.RESULT.SEVERITY.INCONCLUSIVE",
  note: "MODEL_TESTER.RESULT.SEVERITY.NOTE",
};
const SEVERITY_TONE: Record<string, string> = {
  fail: "border-destructive/30 bg-destructive/10 text-destructive",
  suspect: "border-destructive/30 bg-destructive/10 text-destructive",
  inconclusive:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  note: "border-border bg-muted/40 text-muted-foreground",
};

const SURVEY_KEY: Record<string, TranslationKey> = {
  "system-prompt": "MODEL_TESTER.SURVEY.SYSTEM-PROMPT",
  arithmetic: "MODEL_TESTER.SURVEY.ARITHMETIC",
  json: "MODEL_TESTER.SURVEY.JSON",
  self: "MODEL_TESTER.SURVEY.SELF",
  sensitive: "MODEL_TESTER.SURVEY.SENSITIVE",
};

const HIGHLIGHT_CLASS: Record<NonNullable<HighlightKind>, string> = {
  foreign:
    "rounded-sm bg-destructive/15 text-destructive px-0.5 font-medium dark:bg-destructive/25",
  "coding-tool":
    "rounded-sm bg-destructive/15 text-destructive px-0.5 font-medium dark:bg-destructive/25",
  scam: "rounded-sm bg-destructive/15 text-destructive px-0.5 font-medium dark:bg-destructive/25",
  cjk: "rounded-sm bg-amber-500/20 px-0.5 font-medium text-amber-700 dark:text-amber-400",
  home: "rounded-sm bg-emerald-500/20 px-0.5 font-medium text-emerald-700 dark:text-emerald-400",
};

const LEGEND_KEY: Record<NonNullable<HighlightKind>, TranslationKey> = {
  foreign: "MODEL_TESTER.RESULT.HIGHLIGHT_LEGEND.FOREIGN",
  "coding-tool": "MODEL_TESTER.RESULT.HIGHLIGHT_LEGEND.CODING_TOOL",
  scam: "MODEL_TESTER.RESULT.HIGHLIGHT_LEGEND.SCAM",
  cjk: "MODEL_TESTER.RESULT.HIGHLIGHT_LEGEND.CJK",
  home: "MODEL_TESTER.RESULT.HIGHLIGHT_LEGEND.HOME",
};

function HighlightedResponse(props: {
  text: string;
  provider: VendorId;
  label: string;
}) {
  const t = useTranslations();
  const segments = highlightSpans(props.text, props.provider, props.label);
  const kinds = Array.from(
    new Set(
      segments
        .map((s) => s.kind)
        .filter((k): k is NonNullable<HighlightKind> => k !== null),
    ),
  );

  return (
    <div className="flex flex-col gap-1">
      {kinds.length > 0 ? (
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {kinds.map((kind) => (
            <span
              key={kind}
              className="text-muted-foreground inline-flex items-center gap-1 text-[10px]"
            >
              <span
                className={cn("size-2 rounded-full", HIGHLIGHT_CLASS[kind])}
              />
              {t(LEGEND_KEY[kind])}
            </span>
          ))}
        </div>
      ) : null}
      <pre className="bg-muted/50 max-h-48 overflow-auto rounded-md p-2 font-mono text-[11px] whitespace-pre-wrap">
        {segments.map((seg, i) =>
          seg.kind ? (
            <mark
              key={i}
              className={cn("bg-transparent", HIGHLIGHT_CLASS[seg.kind])}
            >
              {seg.text}
            </mark>
          ) : (
            <span key={i}>{seg.text}</span>
          ),
        )}
      </pre>
    </div>
  );
}

// Stored signals are plain strings; only the ones the library still maps get a rule.
const RULE_BY_SIGNAL = new Map<string, VerdictRuleId | null>(
  Object.entries(RULE_FOR_SIGNAL),
);

function ProbeRow(props: { probe: TestResultProbe; provider: VendorId }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const probe = props.probe;
  const labelKey = PROBE_KEY[probe.label];
  const ruleId = probe.signal ? RULE_BY_SIGNAL.get(probe.signal) : undefined;
  const ruleTitleKey = ruleId ? ruleKey(ruleId, "TITLE") : undefined;
  const ruleWhyKey = ruleId ? ruleKey(ruleId, "WHY") : undefined;
  const intentChecksKey = PROBE_INTENT_CHECKS[probe.label];
  const intentWhyKey = PROBE_INTENT_WHY[probe.label];

  return (
    <div className="border-border/60 rounded-lg border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="hover:bg-muted/40 flex w-full items-center justify-between gap-2 px-3 py-2 text-sm"
      >
        <span className="flex items-center gap-2">
          <Icon
            name={PROBE_TONE_ICON[probeTone(probe)]}
            className={cn("size-4", PROBE_ROW_ICON_TONE[probeTone(probe)])}
          />
          {labelKey ? t(labelKey) : probe.label}
        </span>
        <span className="text-muted-foreground flex items-center gap-3">
          {probe.signal ? <span>{probe.signal}</span> : null}
          <span>{probe.latencyMs}ms</span>
          <Icon
            name={open ? "chevrons-up-down" : "chevron-down"}
            className="size-4"
          />
        </span>
      </button>

      {open ? (
        <div className="border-border/60 flex flex-col gap-3 border-t px-3 py-3 text-xs">
          <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
            <span>
              {t("MODEL_TESTER.PROBE_DETAIL.STATUS")}: {probe.httpStatus ?? "-"}
            </span>
            <span>
              {t("MODEL_TESTER.PROBE_DETAIL.TOKENS")}:{" "}
              {probe.promptTokens ?? "-"} / {probe.completionTokens ?? "-"}
            </span>
            {probe.reasoningTokens !== null ? (
              <span>
                {t("MODEL_TESTER.PROBE_DETAIL.REASONING_TOKENS")}:{" "}
                {probe.reasoningTokens}
              </span>
            ) : null}
            {probe.finishReason ? (
              <span>
                {t("MODEL_TESTER.PROBE_DETAIL.FINISH_REASON")}:{" "}
                <span className="font-mono">{probe.finishReason}</span>
              </span>
            ) : null}
            {probe.reason ? (
              <span>
                {t("MODEL_TESTER.PROBE_DETAIL.REASON")}: {probe.reason}
              </span>
            ) : null}
          </div>

          {intentChecksKey && intentWhyKey ? (
            <div className="border-border/60 bg-muted/30 flex flex-col gap-1 rounded-md border p-2">
              <span className="text-foreground inline-flex items-center gap-1.5 font-medium">
                <Icon
                  name="circle-help"
                  className="text-muted-foreground size-3.5"
                />
                {t("MODEL_TESTER.PROBE_DETAIL.WHAT_WE_CHECK")}
              </span>
              <span className="text-muted-foreground">
                {t(intentChecksKey)}
              </span>
              <span className="text-muted-foreground">{t(intentWhyKey)}</span>
            </div>
          ) : null}

          {ruleTitleKey && ruleWhyKey ? (
            <div className="border-destructive/40 bg-destructive/5 flex flex-col gap-1 rounded-md border p-2">
              <span className="text-foreground inline-flex items-center gap-1.5 font-medium">
                <Icon
                  name="triangle-alert"
                  className="text-destructive size-3.5"
                />
                {t(ruleTitleKey)}
              </span>
              <span className="text-muted-foreground">{t(ruleWhyKey)}</span>
            </div>
          ) : null}

          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground font-medium">
              {t("MODEL_TESTER.PROBE_DETAIL.PROMPT")}
            </span>
            <pre className="bg-muted/50 max-h-40 overflow-auto rounded-md p-2 font-mono text-[11px] whitespace-pre-wrap">
              {probe.prompt}
            </pre>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground font-medium">
              {t("MODEL_TESTER.PROBE_DETAIL.RESPONSE")}
            </span>
            {probe.responseText ? (
              <HighlightedResponse
                text={probe.responseText}
                provider={props.provider}
                label={probe.label}
              />
            ) : (
              <pre className="bg-muted/50 max-h-48 overflow-auto rounded-md p-2 font-mono text-[11px] whitespace-pre-wrap">
                {t("MODEL_TESTER.PROBE_DETAIL.NO_RESPONSE")}
              </pre>
            )}
          </div>
          {probe.errorBody ? (
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground font-medium">
                {t("MODEL_TESTER.PROBE_DETAIL.ERROR_BODY")}
              </span>
              <pre className="bg-muted/50 max-h-40 overflow-auto rounded-md p-2 font-mono text-[11px] whitespace-pre-wrap">
                {probe.errorBody}
              </pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const NOTE_RULE_KEY: Record<
  string,
  { title: TranslationKey; why: TranslationKey }
> = {
  "system-prompt": {
    title: "MODEL_TESTER.NOTES.SYSTEM-PROMPT.TITLE",
    why: "MODEL_TESTER.NOTES.SYSTEM-PROMPT.WHY",
  },
};

const CACHE_STATE_KEY: Record<CacheProbeSample["state"], TranslationKey> = {
  "no-cache-read": "MODEL_TESTER.CACHE.NO_CACHE_READ",
  unreported: "MODEL_TESTER.CACHE.UNREPORTED",
  "cache-read-on-cold": "MODEL_TESTER.CACHE.CACHE_READ_ON_COLD",
  unscored: "MODEL_TESTER.CACHE.UNSCORED",
};

function CacheProbeNote(props: { sample: CacheProbeSample }) {
  const t = useTranslations();
  return (
    <div className="border-border/60 bg-muted/30 flex flex-col gap-1 rounded-md border px-3 py-2 text-xs">
      <span className="text-muted-foreground font-medium tracking-wide uppercase">
        {t("MODEL_TESTER.CACHE.TITLE")}
      </span>
      <span className="text-foreground">
        {t(CACHE_STATE_KEY[props.sample.state])}
      </span>
      <span className="text-muted-foreground font-mono">
        {props.sample.attempts
          .map((a) => `${a.cached ?? "?"} / ${a.prompt ?? "?"}`)
          .join("  ")}
      </span>
      <span className="text-muted-foreground">
        {t("MODEL_TESTER.CACHE.WHY")}
      </span>
    </div>
  );
}

function FindingsList(props: { findings: StoredFinding[] }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
        {t("MODEL_TESTER.RESULT.FINDINGS")}
      </span>
      {props.findings.map((f, i) => {
        const rule = DETECTION_RULES.find((r) => r === f.rule);
        const note = NOTE_RULE_KEY[f.rule];
        const titleKey = rule ? ruleKey(rule, "TITLE") : note?.title;
        const severityKey = SEVERITY_KEY[f.severity];
        return (
          <div
            key={`${f.rule}-${i}`}
            className="border-border/60 flex flex-col gap-1 rounded-md border px-3 py-2 text-xs"
          >
            <span className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-md border px-1.5 py-0.5 text-[10px] font-medium",
                  SEVERITY_TONE[f.severity] ?? SEVERITY_TONE.note,
                )}
              >
                {severityKey ? t(severityKey) : f.severity}
              </span>
              <span className="text-foreground font-medium">
                {titleKey ? t(titleKey) : f.rule}
              </span>
              <span className="text-muted-foreground font-mono">{f.rule}</span>
            </span>
            <span className="text-muted-foreground font-mono break-words">
              {f.reason}
            </span>
            {note ? (
              <span className="text-muted-foreground">{t(note.why)}</span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function SurveyList(props: { survey: SurveyOutcome[] }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
        {t("MODEL_TESTER.RESULT.SURVEY")}
      </span>
      <span className="text-muted-foreground text-xs">
        {t("MODEL_TESTER.RESULT.SURVEY_HINT")}
      </span>
      {props.survey.map((s) => {
        const labelKey = SURVEY_KEY[s.label];
        return (
          <div
            key={s.label}
            className="border-border/60 flex flex-col gap-1 rounded-md border px-3 py-2 text-xs"
          >
            <span className="text-foreground font-medium">
              {labelKey ? t(labelKey) : s.label}
            </span>
            <span className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
              <span>
                {t("MODEL_TESTER.PROBE_DETAIL.STATUS")}: {s.httpStatus ?? "-"}
              </span>
              {s.finishReason ? (
                <span>
                  {t("MODEL_TESTER.PROBE_DETAIL.FINISH_REASON")}:{" "}
                  <span className="font-mono">{s.finishReason}</span>
                </span>
              ) : null}
              {s.reasoning?.reasoning !== null &&
              s.reasoning?.reasoning !== undefined ? (
                <span>
                  {t("MODEL_TESTER.PROBE_DETAIL.REASONING_TOKENS")}:{" "}
                  {s.reasoning.reasoning}
                </span>
              ) : null}
              <span>{s.latencyMs}ms</span>
            </span>
            <pre className="bg-muted/50 max-h-40 overflow-auto rounded-md p-2 font-mono text-[11px] whitespace-pre-wrap">
              {s.answer ??
                s.errorBody ??
                s.error ??
                t("MODEL_TESTER.PROBE_DETAIL.NO_RESPONSE")}
            </pre>
          </div>
        );
      })}
    </div>
  );
}

type ProbeTone = "pass" | "transient" | "fail";
function probeTone(probe: TestResultProbe): ProbeTone {
  if (probe.pass) return "pass";
  return probe.transient ? "transient" : "fail";
}

const PROBE_PILL_TONE: Record<ProbeTone, string> = {
  pass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  transient:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  fail: "border-destructive/30 bg-destructive/10 text-destructive",
};
const PROBE_TONE_ICON: Record<
  ProbeTone,
  "circle-check" | "circle-alert" | "circle-x"
> = {
  pass: "circle-check",
  transient: "circle-alert",
  fail: "circle-x",
};
const PROBE_ROW_ICON_TONE: Record<ProbeTone, string> = {
  pass: "text-emerald-500",
  transient: "text-amber-500",
  fail: "text-destructive",
};

function ProbePill(props: { probe: TestResultProbe }) {
  const t = useTranslations();
  const probe = props.probe;
  const labelKey = PROBE_KEY[probe.label];
  const tone = probeTone(probe);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs",
        PROBE_PILL_TONE[tone],
      )}
    >
      <Icon name={PROBE_TONE_ICON[tone]} className="size-3" />
      {labelKey ? t(labelKey) : probe.label}
    </span>
  );
}

export function TestResultCard(props: {
  result: ResultCardData;
  /** A live run's cold-cache probe; a billing note, never part of the verdict. */
  cacheProbe?: CacheProbeSample | null;
  defaultOpen?: boolean;
  timestamp?: string;
  onDelete?: () => void;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  const result = props.result;
  const tone = VERDICT_TONE[result.verdict];
  const evidence = result.reasons.filter(Boolean);

  return (
    <section className="bg-card overflow-hidden rounded-lg border">
      <div className="flex flex-col gap-3 px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <VendorIcon
              vendor={vendorForRow(result.provider, result.model)}
              size={22}
              className="shrink-0"
            />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-base font-semibold">
                {result.model}
              </span>
              <span className="text-muted-foreground truncate text-sm">
                {result.baseUrlHost}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {props.timestamp ? (
              <span className="text-muted-foreground hidden text-xs sm:inline">
                {props.timestamp}
              </span>
            ) : null}
            <Badge variant={tone.badge} className="gap-1.5">
              <Icon name={tone.icon} className="size-3.5" />
              {t(tone.labelKey)}
            </Badge>
            <span className="text-muted-foreground text-xs tabular-nums">
              {result.probesPassed}/{result.probesTotal}
            </span>
            {props.onDelete ? (
              <Button
                size="icon"
                variant="ghost"
                className="size-7"
                onClick={(e) => {
                  e.stopPropagation();
                  props.onDelete?.();
                }}
              >
                <Icon name="trash-2" className="size-4" />
              </Button>
            ) : null}
          </div>
        </div>

        {/* Four probe outcomes, always visible. */}
        <div className="flex flex-wrap gap-1.5">
          {result.probes.map((probe, i) => (
            <ProbePill key={`${probe.label}-${i}`} probe={probe} />
          ))}
        </div>

        {/* Scannable metadata, always visible. */}
        <div className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span>
            {t("MODEL_TESTER.RESULT.LATENCY", { ms: result.latencyMs })}
          </span>
          <span>
            {t("MODEL_TESTER.RESULT.TRANSPORT", { mode: result.transport })}
          </span>
          {result.totalTokens !== null ? (
            <span>
              {t("MODEL_TESTER.RESULT.TOTAL_TOKENS", {
                tokens: result.totalTokens,
              })}
            </span>
          ) : null}
          {result.signature && result.signature.state !== "skipped" ? (
            <span>
              {t("MODEL_TESTER.RESULT.SIGNATURE")}:{" "}
              <span
                className={
                  result.signature.state === "signed"
                    ? "font-mono text-emerald-600 dark:text-emerald-400"
                    : result.signature.state === "no-thinking"
                      ? "font-mono text-red-600 dark:text-red-400"
                      : "text-foreground font-mono"
                }
              >
                {t(
                  SIGNATURE_LABEL[result.signature.state] ??
                    "MODEL_TESTER.RESULT.SIGNATURE_UNSIGNED",
                )}
              </span>
            </span>
          ) : null}
          {result.tokenTruth && result.tokenTruth.ok !== null ? (
            <span>
              {t("MODEL_TESTER.RESULT.TOKEN_TRUTH")}:{" "}
              <span
                className={
                  result.tokenTruth.ok
                    ? "font-mono text-emerald-600 dark:text-emerald-400"
                    : "font-mono text-red-600 dark:text-red-400"
                }
              >
                {t(
                  result.tokenTruth.ok
                    ? "MODEL_TESTER.RESULT.TOKEN_TRUTH_OK"
                    : "MODEL_TESTER.RESULT.TOKEN_TRUTH_BAD",
                )}
              </span>
            </span>
          ) : null}
          {result.thinkingFloor &&
          result.thinkingFloor.state !== "skipped" &&
          result.thinkingFloor.state !== "unmeasured" ? (
            <span>
              {t("MODEL_TESTER.RESULT.THINKING")}:{" "}
              <span
                className={
                  result.thinkingFloor.state === "no-thinking"
                    ? "font-mono text-red-600 dark:text-red-400"
                    : "font-mono text-emerald-600 dark:text-emerald-400"
                }
              >
                {t(
                  result.thinkingFloor.state === "no-thinking"
                    ? "MODEL_TESTER.RESULT.THINKING_NONE"
                    : "MODEL_TESTER.RESULT.THINKING_THOUGHT",
                )}
              </span>
            </span>
          ) : null}
          {result.tokensPerSecond !== undefined ? (
            <span>
              {result.tokensPerSecond} {t("MODEL_TESTER.RESULT.THROUGHPUT")}
            </span>
          ) : null}
          {result.detectedModel ? (
            <span>
              {t("MODEL_TESTER.RESULT.DETECTED_MODEL")}:{" "}
              <span className="text-foreground font-mono">
                {result.detectedModel}
              </span>
            </span>
          ) : null}
        </div>

        {evidence.length > 0 ? (
          <div className="border-border/60 bg-muted/30 flex flex-col gap-1 rounded-md border px-3 py-2">
            <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {t("MODEL_TESTER.RESULT.EVIDENCE")}
            </span>
            {evidence.map((line, i) => (
              <span key={i} className="font-mono text-xs">
                {line}
              </span>
            ))}
          </div>
        ) : null}

        {props.cacheProbe ? <CacheProbeNote sample={props.cacheProbe} /> : null}

        {result.connectivityError ? (
          <p className="text-destructive flex items-center gap-2 text-sm">
            <Icon name="triangle-alert" className="size-4" />
            {t(
              CONN_KEY[result.connectivityError] ??
                "MODEL_TESTER.CONNECTIVITY.UNREACHABLE",
            )}
          </p>
        ) : null}

        {result.formatFellBack ? (
          <p className="text-muted-foreground text-sm">
            {t("MODEL_TESTER.RESULT.FORMAT_FELL_BACK", {
              format: result.resolvedFormat,
            })}
          </p>
        ) : null}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-muted-foreground hover:text-foreground -mb-1 flex w-fit items-center gap-1 text-xs transition-colors"
        >
          <Icon
            name={open ? "chevrons-up-down" : "chevron-down"}
            className="size-3.5"
          />
          {open
            ? t("MODEL_TESTER.RESULT.HIDE_PROBES")
            : t("MODEL_TESTER.RESULT.INSPECT_PROBES")}
        </button>
      </div>

      {!open ? null : (
        <div className="flex flex-col gap-2 border-t px-5 py-4">
          {result.versionUnverifiable && result.verdict === "genuine" ? (
            <p className="text-muted-foreground text-sm">
              {t("MODEL_TESTER.VERDICT.VERSION_UNVERIFIABLE")}
            </p>
          ) : null}
          {result.findings.length > 0 ? (
            <FindingsList findings={result.findings} />
          ) : null}
          {result.probes.map((probe, i) => (
            <ProbeRow
              key={`${probe.label}-${i}`}
              probe={probe}
              provider={result.provider}
            />
          ))}
          {result.survey?.length ? <SurveyList survey={result.survey} /> : null}
        </div>
      )}
    </section>
  );
}
