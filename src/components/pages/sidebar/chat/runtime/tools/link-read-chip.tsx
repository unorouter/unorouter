"use client";

import { Value } from "@sinclair/typebox/value";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { linkHost } from "@/lib/ai/chat/pipeline/link-read";
import { isTranslationKey } from "@/lib/config/constants";
import { cn } from "@/lib/utils";
import { linkReadData } from "@/lib/validation/chat";

export function LinkReadChip(props: { data: unknown }) {
  const t = useTranslations();
  if (!Value.Check(linkReadData, props.data)) return null;
  const d = props.data;
  const host = linkHost(d.url);
  const error = d.error ?? "";
  const reason =
    isTranslationKey(error) && t.has(error) ? t(error) : error || null;
  const label = d.ok
    ? t("CHAT.LINK_READ.READ", { title: d.title || host })
    : t("CHAT.LINK_READ.FAILED", { domain: host });
  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            className={cn(
              "mt-1.5 mr-1.5 inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-tight",
              d.ok
                ? "text-muted-foreground hover:text-foreground"
                : "border-destructive/40 text-destructive",
            )}
          >
            <Icon
              name={d.ok ? "check" : "circle-alert"}
              className="size-3 shrink-0"
            />
            <span className="truncate">{label}</span>
          </button>
        }
      />
      <PopoverContent className="w-80 max-w-[90vw] gap-1.5 text-xs">
        <a
          href={d.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-foreground font-medium break-all underline"
        >
          {d.url}
        </a>
        {d.ok ? (
          <span className="text-muted-foreground">
            {d.totalChars > d.chars
              ? t("CHAT.LINK_READ.CHARS_CUT", {
                  chars: d.chars,
                  total: d.totalChars,
                })
              : t("CHAT.LINK_READ.CHARS", { chars: d.chars })}
          </span>
        ) : (
          <>
            {reason && <span className="text-destructive">{reason}</span>}
            <span className="text-muted-foreground">
              {t("CHAT.LINK_READ.NOT_ADDED")}
            </span>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
