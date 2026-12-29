"use client";

import {
  rehypeHideStars,
  tightenSpacedStars,
} from "@/components/ui/assistant-ui/rehype-hide-stars";
import { rehypeQuoteSpans } from "@/components/ui/assistant-ui/rehype-quote-spans";
import { userThemeAtom } from "@/lib/theme/theme-store";
import { ShikiSyntaxHighlighter } from "@/components/ui/assistant-ui/syntax-highlighter";
import { TooltipIconButton } from "@/components/ui/assistant-ui/tooltip-icon-button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Icon } from "@/components/ui/icon";
import { SmartImage } from "@/components/ui/smart-image";
import {
  allowDataMediaUrls,
  resolveMarkdownMedia,
} from "@/lib/ai/chat/markdown-media";
import {
  jsDisplayVersionAtom,
  transformDisplayJsSync,
} from "@/lib/ai/chat/plugins/engine";
import {
  rehypeDropHoles,
  withHoleRepair,
} from "@/components/ui/assistant-ui/rehype-drop-holes";
import {
  HTML_SANITIZE_SCHEMA,
  escapeUnknownTags,
  hasAllowedHtml,
  splitHiddenBlocks,
} from "@/lib/ai/chat/html-tags";
import {
  COLOR_CLASS,
  STYLE_CLASS,
  convertColorTags,
} from "@/lib/ai/chat/color-tags";
import { stripThinkForDisplay } from "@/lib/ai/chat/think-tags";
import {
  imgVersionAtom,
  replaceImgTokens,
} from "@/lib/db/client/data/media/img-render";
import {
  inlayVersionAtom,
  rememberInlayDimensions,
  replaceInlayTokens,
} from "@/lib/db/client/data/media/inlay-render";
import { setLocalMediaDimensions } from "@/lib/db/client/data/media/media";
import { cn } from "@/lib/utils";
import { downloadBlob } from "@/lib/utils/client";
import { useCopyToClipboard } from "@/hooks/ui/use-copy-to-clipboard";
import {
  ArtifactPreview,
  PREVIEWABLE,
} from "@/components/pages/sidebar/chat/artifacts/artifact-preview";
import { useAuiState } from "@assistant-ui/react";
import {
  type CodeHeaderProps,
  MarkdownTextPrimitive,
  unstable_memoizeMarkdownComponents as memoizeMarkdownComponents,
  useIsMarkdownCodeBlock,
} from "@assistant-ui/react-markdown";
import "@assistant-ui/react-markdown/styles/dot.css";
import { atom, useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import {
  type ComponentProps,
  type FC,
  type SyntheticEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { Pluggable } from "unified";

// Fenced blocks, inline spans, and an UNCLOSED fence, which is every code block
// mid-stream. Splitting on this keeps the math passes out of code, where a
// backslash belongs to the language and not to LaTeX.
const CODE_SPAN_RE = /(```[\s\S]*?```|```[\s\S]*$|~~~[\s\S]*?~~~|`[^`\n]*`)/g;

function outsideCode(text: string, fn: (chunk: string) => string): string {
  return text
    .split(CODE_SPAN_RE)
    .map((part, i) => (i % 2 === 1 ? part : fn(part)))
    .join("");
}

// A regex literal like /\(\(([^()]+)\)\)/ is not math, but rewriting its
// backslash-parens to $...$ made it math, which loaded mathjax, which mutated
// its own tree mid-visit and left a hole every later visitor threw on. The
// delimiters only mean LaTeX outside code.
function normalizeMathDelimiters(text: string): string {
  return outsideCode(text, (chunk) =>
    chunk
      .replace(/\\\[(.+?)\\\]/gs, (_m, inner) => `$$${inner}$$`)
      .replace(/\\\((.+?)\\\)/gs, (_m, inner) => `$${inner}$`),
  );
}

const MATH_DELIMITER_RE = /\$|\\\(|\\\[/;
// Loading mathjax is what the crash needs, so the check that gates it has to
// ignore code for the same reason the rewrite does.
function hasMathOutsideCode(text: string): boolean {
  return text
    .split(CODE_SPAN_RE)
    .some((part, i) => i % 2 === 0 && MATH_DELIMITER_RE.test(part));
}
// Inert stand-in so the media-version subscriptions stay conditional on token
// presence without changing the hook count between renders.
const ZERO_ATOM = atom(0);
let cachedMathjax: Pluggable | null = null;

function useRehypeMathjax(wanted: boolean): Pluggable | null {
  // Lazy form on purpose: the cached plugin is a function, and useState calls
  // a function initial value, which stored mathjax's TRANSFORMER as the plugin.
  // unified then ran that transformer as an attacher with no tree, and every
  // math-bearing message after the first in a session unmounted the thread with
  // "Cannot use 'in' operator to search for 'children' in undefined".
  const [plugin, setPlugin] = useState<Pluggable | null>(() => cachedMathjax);
  useEffect(() => {
    if (!wanted || plugin) return;
    void import("rehype-mathjax")
      .then((m) => {
        cachedMathjax = m.default;
        setPlugin(() => cachedMathjax);
      })
      .catch(() => {});
  }, [wanted, plugin]);
  return wanted ? plugin : null;
}

// The model is told to keep tracking state in an HTML comment so it stays out of
// the prose. It still belongs to the reader, so it folds away here instead of
// disappearing, the same bargain the reasoning box makes.
const HiddenBlocks: FC<{ blocks: string[] }> = (props) => {
  const t = useTranslations();
  return (
    <Collapsible className="aui-md-hidden group/hidden my-2">
      <CollapsibleTrigger className="group/trigger flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <Icon name="eye-off" className="size-3.5 shrink-0" />
        <span>{t("CHAT.HIDDEN_BLOCK", { count: props.blocks.length })}</span>
        <Icon
          name="chevron-down"
          className={cn(
            "size-3.5 shrink-0 transition-transform",
            "group-data-[state=closed]/trigger:-rotate-90",
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className="mt-1.5 overflow-x-auto border-l-2 border-border/60 pl-2 text-xs whitespace-pre-wrap text-muted-foreground">
          {props.blocks.join("\n\n")}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
};

// Letters and digits only, so markdown syntax and typography never count as a cut.
const WORD_CHAR = /[\p{L}\p{N}]/u;
const reportedCuts = new Set<string>();

// The shape of the text around a cut, without its words: letters become a,
// digits 0, and every other character stays as itself or its code point.
function cutShape(text: string, at: number): string {
  return [...text.slice(Math.max(0, at - 24), at + 24)]
    .map((c) =>
      /\p{L}/u.test(c)
        ? "a"
        : /\p{N}/u.test(c)
          ? "0"
          : c === "\n"
            ? "\\n"
            : /[\x20-\x7e]/.test(c)
              ? c
              : `U+${c.codePointAt(0)!.toString(16).toUpperCase()}`,
    )
    .join("");
}

// A long message whose screen text falls short of its source is logged with the
// offset and shape of the cut, so a debug export names the cause with no text.
function useDisplayCutReport(source: string, strippedChars: number) {
  const ref = useRef<HTMLDivElement>(null);
  const messageId = useAuiState((s) => s.message.id);
  const role = useAuiState((s) => s.message.role);
  const running = useAuiState((s) => s.message.status?.type === "running");
  useEffect(() => {
    if (running || source.length < 2000 || reportedCuts.has(messageId)) return;
    const timer = setTimeout(() => {
      const shown =
        (ref.current?.innerText ?? "").match(/[\p{L}\p{N}]/gu) ?? [];
      // Screen-only text (a code block's language label) is skipped over.
      let matched = 0;
      let at = 0;
      for (; at < source.length; at++) {
        const c = source[at]!;
        if (!WORD_CHAR.test(c)) continue;
        let k = matched;
        while (k < shown.length && k < matched + 40 && shown[k] !== c) k++;
        if (k >= shown.length || shown[k] !== c) break;
        matched = k + 1;
      }
      const total = (source.match(/[\p{L}\p{N}]/gu) ?? []).length;
      if (total === 0 || shown.length / total >= 0.85) return;
      reportedCuts.add(messageId);
      logChatDebug("display.cut", {
        role,
        sourceChars: source.length,
        strippedChars,
        sourceWordChars: total,
        shownWordChars: shown.length,
        cutAt: at,
        shape: cutShape(source, at),
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [source, strippedChars, running, messageId, role]);
  return ref;
}

export const MarkdownText = () => {
  const hasMath = useAuiState((s) =>
    s.message.content.some(
      (p) => p.type === "text" && hasMathOutsideCode(p.text),
    ),
  );
  const mathjax = useRehypeMathjax(hasMath);
  const messageText = useAuiState((s) =>
    s.message.content.map((p) => (p.type === "text" ? p.text : "")).join("\n"),
  );
  // An unclosed <thinking> or <!-- hides the rest of a streaming reply; in a
  // user's own text it is just text, and a pasted prompt lost its whole tail.
  const fromUser = useAuiState((s) => s.message.role === "user");
  const displayText = (text: string) =>
    fromUser ? text : splitHiddenBlocks(stripThinkForDisplay(text)).text;
  const hidden = fromUser
    ? { text: messageText, blocks: [] }
    : splitHiddenBlocks(stripThinkForDisplay(messageText));
  // Each text part renders separately, so it is measured against its own text.
  const partText = useAuiState((s) =>
    s.part.type === "text" ? s.part.text : "",
  );
  const cutRef = useDisplayCutReport(partText, displayText(partText).length);
  const html = hasAllowedHtml(convertColorTags(hidden.text));
  // The media counters are global and bump per resolved image; subscribing
  // every message re-parsed N messages x M images of base64 URIs and froze
  // image-heavy threads.
  const hasInlayToken = useAuiState((s) =>
    s.message.content.some(
      (p) => p.type === "text" && p.text.includes("{{inlay::"),
    ),
  );
  const hasImgToken = useAuiState((s) =>
    s.message.content.some(
      (p) => p.type === "text" && p.text.includes("{{img::"),
    ),
  );
  useAtomValue(hasInlayToken ? inlayVersionAtom : ZERO_ATOM);
  useAtomValue(hasImgToken ? imgVersionAtom : ZERO_ATOM);
  // Unconditional: gated on a handler existing, a plugin enabled mid-session
  // would bump a counter nobody reads. It never changes without plugins.
  useAtomValue(jsDisplayVersionAtom);
  const hideStars =
    useAtomValue(userThemeAtom).scopes.chat?.all?.["md-asterisks"] === "hide";
  return (
    <div ref={cutRef} className="contents">
      <MarkdownTextPrimitive
        remarkPlugins={[
          [remarkGfm, { singleTilde: false }],
          remarkBreaks,
          remarkMath,
        ]}
        // rehypeDropHoles brackets the chain against holes left by a plugin that
        // splices children mid-traversal. mathjax additionally gets wrapped,
        // because it throws INSIDE its own visitParents and a bracketing pass
        // never runs: without the wrapper one unlucky message unmounts entirely.
        // rehypeRaw rebuilds the tree from positions, so it has to run before
        // quote spans and mathjax, which both emit position-less nodes.
        rehypePlugins={[
          rehypeDropHoles,
          ...(html
            ? ([
                rehypeRaw,
                [rehypeSanitize, HTML_SANITIZE_SCHEMA],
              ] as Pluggable[])
            : []),
          ...(mathjax ? [withHoleRepair(mathjax)] : []),
          rehypeQuoteSpans,
          ...(hideStars ? [rehypeHideStars] : []),
          rehypeDropHoles,
        ]}
        urlTransform={allowDataMediaUrls}
        className="aui-md"
        components={defaultComponents}
        preprocess={(text) => {
          let t = displayText(text);
          if (t.includes("{{inlay::")) t = replaceInlayTokens(t);
          if (t.includes("{{img::")) t = replaceImgTokens(t);
          // After the plugin pass on purpose: a display handler returns a string
          // that is spliced straight in, so its output goes through the same
          // allowlist as the model's.
          t = outsideCode(transformDisplayJsSync(t), (chunk) =>
            escapeUnknownTags(convertColorTags(chunk)),
          );
          if (hideStars) t = outsideCode(t, tightenSpacedStars);
          return normalizeMathDelimiters(t);
        }}
      />
      {hidden.blocks.length > 0 ? (
        <HiddenBlocks blocks={hidden.blocks} />
      ) : null}
    </div>
  );
};

// For text outside a chat runtime (a room guest's transcript): the same
// components and quote styling, without the message-scope lookups that drive
// math, inlays and plugins.
// This text was written by another person in the room, not by the reader, so the
// allowlist matters more here than anywhere else: the raw pass runs
// unconditionally and everything outside it is escaped to plain text.
export const StandaloneMarkdownText: FC = () => (
  <MarkdownTextPrimitive
    remarkPlugins={[[remarkGfm, { singleTilde: false }], remarkBreaks]}
    rehypePlugins={[
      rehypeDropHoles,
      rehypeRaw,
      [rehypeSanitize, HTML_SANITIZE_SCHEMA],
      rehypeQuoteSpans,
      rehypeDropHoles,
    ]}
    urlTransform={allowDataMediaUrls}
    className="aui-md"
    components={defaultComponents}
    preprocess={(text) =>
      outsideCode(splitHiddenBlocks(stripThinkForDisplay(text)).text, (chunk) =>
        escapeUnknownTags(convertColorTags(chunk)),
      )
    }
  />
);

const CodeHeader: FC<CodeHeaderProps> = (props) => {
  const t = useTranslations();
  const { isCopied, copy } = useCopyToClipboard();
  const [previewOpen, setPreviewOpen] = useState(false);
  const language = (props.language ?? "").toLowerCase();
  const canPreview = PREVIEWABLE.has(language) && !!props.code;
  const onCopy = () => {
    if (!props.code || isCopied) return;
    void copy(props.code);
  };

  return (
    <div className="aui-code-header-root mt-2.5 flex items-center justify-between rounded-t-lg border border-b-0 border-border/50 bg-muted/50 px-3 py-1.5 text-xs">
      <span className="aui-code-header-language font-medium text-muted-foreground lowercase">
        {props.language}
      </span>
      <div className="flex items-center gap-1">
        {canPreview && (
          <TooltipIconButton
            tooltip={t("CHAT.ARTIFACT.PREVIEW")}
            onClick={() => setPreviewOpen(true)}
          >
            <Icon name="eye" />
          </TooltipIconButton>
        )}
        <TooltipIconButton tooltip={t("CHAT.ACTION.COPY")} onClick={onCopy}>
          {!isCopied && <Icon name="copy" />}
          {isCopied && <Icon name="check" />}
        </TooltipIconButton>
      </div>
      {canPreview && (
        <ArtifactPreview
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          language={language}
          code={props.code ?? ""}
        />
      )}
    </div>
  );
};

const defaultComponents = memoizeMarkdownComponents({
  h1: ({ className, ...props }) => (
    <h1
      className={cn(
        "aui-md-h1 mb-2 scroll-m-20 text-base font-semibold first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h2: ({ className, ...props }) => (
    <h2
      className={cn(
        "aui-md-h2 mt-3 mb-1.5 scroll-m-20 text-sm font-semibold first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h3: ({ className, ...props }) => (
    <h3
      className={cn(
        "aui-md-h3 mt-2.5 mb-1 scroll-m-20 text-sm font-semibold first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h4: ({ className, ...props }) => (
    <h4
      className={cn(
        "aui-md-h4 mt-2 mb-1 scroll-m-20 text-sm font-medium first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h5: ({ className, ...props }) => (
    <h5
      className={cn(
        "aui-md-h5 mt-2 mb-1 text-sm font-medium first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h6: ({ className, ...props }) => (
    <h6
      className={cn(
        "aui-md-h6 mt-2 mb-1 text-sm font-medium first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  span: function ColorSpan(
    props: ComponentProps<"span"> & {
      "data-rp-color"?: string;
      "data-rp-style"?: string;
    },
  ) {
    const color = props["data-rp-color"];
    if (!color) return <span {...props} />;
    const named = COLOR_CLASS[color];
    const style = props["data-rp-style"];
    return (
      <span
        {...props}
        className={cn(
          named,
          style ? STYLE_CLASS[style] : undefined,
          props.className,
        )}
        style={named ? undefined : { color }}
      />
    );
  },
  p: ({ className, ...props }) => (
    <p
      className={cn(
        "aui-md-p my-2.5 leading-normal first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  a: ({ className, ...props }) => (
    <a
      className={cn(
        "aui-md-a text-primary hover:text-primary/80 underline underline-offset-2",
        className,
      )}
      {...props}
    />
  ),
  blockquote: ({ className, ...props }) => (
    <blockquote
      className={cn(
        "aui-md-blockquote border-muted-foreground/30 text-muted-foreground my-2.5 border-l-2 pl-3 italic",
        className,
      )}
      {...props}
    />
  ),
  ul: ({ className, ...props }) => (
    <ul
      className={cn(
        "aui-md-ul marker:text-muted-foreground my-2 ml-4 list-disc [&>li]:mt-1",
        className,
      )}
      {...props}
    />
  ),
  ol: ({ className, ...props }) => (
    <ol
      className={cn(
        "aui-md-ol marker:text-muted-foreground my-2 ml-4 list-decimal [&>li]:mt-1",
        className,
      )}
      {...props}
    />
  ),
  hr: ({ className, ...props }) => (
    <hr
      className={cn("aui-md-hr border-muted-foreground/20 my-2", className)}
      {...props}
    />
  ),
  table: ({ className, ...props }) => (
    <table
      className={cn(
        "aui-md-table my-2 w-full border-separate border-spacing-0 overflow-y-auto",
        className,
      )}
      {...props}
    />
  ),
  th: ({ className, ...props }) => (
    <th
      className={cn(
        "aui-md-th bg-muted px-2 py-1 text-left font-medium first:rounded-tl-lg last:rounded-tr-lg [[align=center]]:text-center [[align=right]]:text-right",
        className,
      )}
      {...props}
    />
  ),
  td: ({ className, ...props }) => (
    <td
      className={cn(
        "aui-md-td border-muted-foreground/20 border-b border-l px-2 py-1 text-left last:border-r [[align=center]]:text-center [[align=right]]:text-right",
        className,
      )}
      {...props}
    />
  ),
  tr: ({ className, ...props }) => (
    <tr
      className={cn(
        "aui-md-tr m-0 border-b p-0 first:border-t [&:last-child>td:first-child]:rounded-bl-lg [&:last-child>td:last-child]:rounded-br-lg",
        className,
      )}
      {...props}
    />
  ),
  li: ({ className, ...props }) => (
    <li className={cn("aui-md-li leading-normal", className)} {...props} />
  ),
  sup: ({ className, ...props }) => (
    <sup
      className={cn("aui-md-sup [&>a]:text-xs [&>a]:no-underline", className)}
      {...props}
    />
  ),
  pre: ({ className, ...props }) => (
    <pre
      className={cn(
        "aui-md-pre border-border/50 bg-muted/30 overflow-x-auto overscroll-x-contain rounded-t-none rounded-b-lg border border-t-0 p-3 text-xs leading-relaxed",
        className,
      )}
      {...props}
    />
  ),
  code: function Code({ className, ...props }) {
    const isCodeBlock = useIsMarkdownCodeBlock();
    return (
      <code
        className={cn(
          !isCodeBlock &&
            "aui-md-inline-code border-border/50 bg-muted/50 rounded-md border px-1.5 py-0.5 font-mono text-[0.85em]",
          className,
        )}
        {...props}
      />
    );
  },
  CodeHeader,
  SyntaxHighlighter: ShikiSyntaxHighlighter,
  img: function MarkdownImage({ src, alt, title }) {
    const t = useTranslations();
    const { isCopied, copy } = useCopyToClipboard();
    const imgSrc = typeof src === "string" ? src : undefined;
    const media = resolveMarkdownMedia(imgSrc, alt);
    const inlayMediaId = media.inlayMediaId;
    const isVideo = !!imgSrc && media.kind === "video";
    const isAudio = !!imgSrc && media.kind === "audio";
    const showCopyLink = !media.isDataUri;
    const showActions = !!imgSrc && !isAudio;

    // The saved file needs an extension matching the actual bytes: an alt-derived
    // name like "inlay:x@WxH" (or a wrong extension) makes iOS save a file that
    // no uploader takes back, including our own img2img.
    const handleDownload = async () => {
      if (!imgSrc) return;
      const res = await fetch(imgSrc, { cache: "no-cache" });
      const blob = await res.blob();
      const ext =
        blob.type === "image/jpeg"
          ? "jpg"
          : blob.type === "image/webp"
            ? "webp"
            : blob.type === "image/png"
              ? "png"
              : (blob.type.split("/")[1] ?? "bin");
      const base = (inlayMediaId ?? alt ?? "download").replace(/[^\w-]+/g, "-");
      downloadBlob(blob, `${base}.${ext}`);
    };

    const handleCopyLink = () => {
      if (!imgSrc) return;
      void copy(imgSrc);
    };

    // An image growing from zero height on decode reads to the bottom-pin as the
    // user scrolling away. Rows saved before dimensions were probed are measured
    // here once and backfilled.
    const handleLoad = (e: SyntheticEvent<HTMLImageElement>) => {
      const el = e.currentTarget;
      if (media.aspectRatio || !inlayMediaId) return;
      if (!el.naturalWidth || !el.naturalHeight) return;
      rememberInlayDimensions(inlayMediaId, el.naturalWidth, el.naturalHeight);
      void setLocalMediaDimensions(
        inlayMediaId,
        el.naturalWidth,
        el.naturalHeight,
      ).catch(() => {});
    };

    return (
      <span className="group/img relative my-2 block first:mt-0 last:mb-0">
        {isAudio ? (
          <audio src={imgSrc} controls className="w-full max-w-md" />
        ) : isVideo ? (
          <video src={imgSrc} controls className="max-w-full rounded-lg" />
        ) : imgSrc ? (
          <SmartImage
            src={imgSrc}
            alt={alt ?? ""}
            title={title}
            width={0}
            height={0}
            onLoad={handleLoad}
            style={
              inlayMediaId
                ? { aspectRatio: media.aspectRatio ?? 1 }
                : media.isAsset && media.width && media.aspectRatio
                  ? // Assets render at natural size; their measured dimensions
                    // ride the alt token, so the exact box exists pre-decode.
                    // No inline max-width: it would override the user's asset
                    // resize slider (.aui-md img[data-asset] max-width rule);
                    // the max-w-full class caps the width instead.
                    {
                      width: media.width,
                      aspectRatio: media.aspectRatio,
                    }
                  : // No dimensions known: a min-height still stops the jump
                    // from zero that shoves the thread while a reply streams.
                    { minHeight: "12rem" }
            }
            // Data URIs bypass next/image, so the browser decodes for the sizes
            // hint: "100vw" cost GBs of RAM on a few 4K images.
            sizes="(max-width: 768px) 100vw, 768px"
            loading="lazy"
            decoding="async"
            data-asset={media.isAsset ? "" : undefined}
            className={cn(
              "max-w-full rounded-lg",
              // Generated images fill the column so the reserved aspect-ratio box
              // drives height; author assets keep their natural size.
              inlayMediaId ? "h-auto w-full" : "h-auto w-auto",
            )}
          />
        ) : null}
        {showActions && (
          <span className="absolute top-2 left-2 flex gap-1 opacity-0 transition-opacity group-hover/img:opacity-100 max-md:opacity-100">
            <TooltipIconButton
              tooltip={t("CHAT.ACTION.DOWNLOAD")}
              variant="outline"
              className="size-7 bg-background/80 backdrop-blur-sm"
              onClick={handleDownload}
            >
              <Icon name="download" className="size-3.5" />
            </TooltipIconButton>
            {showCopyLink && (
              <TooltipIconButton
                tooltip={
                  isCopied
                    ? t("CHAT.SHARE.LINK_COPIED")
                    : t("CHAT.ACTION.COPY_LINK")
                }
                variant="outline"
                className="size-7 bg-background/80 backdrop-blur-sm"
                onClick={handleCopyLink}
              >
                {isCopied ? (
                  <Icon name="check" className="size-3.5" />
                ) : (
                  <Icon name="link" className="size-3.5" />
                )}
              </TooltipIconButton>
            )}
            {inlayMediaId && (
              <TooltipIconButton
                tooltip={t("CHAT.IMAGE_PROMPT.VIEW")}
                variant="outline"
                className="size-7 bg-background/80 backdrop-blur-sm"
                onClick={() =>
                  void import("@/components/pages/sidebar/chat/illustrator/prompt-dialog-store").then(
                    (m) => m.openImagePromptDialog(inlayMediaId),
                  )
                }
              >
                <Icon name="rotate-cw" className="size-3.5" />
              </TooltipIconButton>
            )}
          </span>
        )}
      </span>
    );
  },
});
