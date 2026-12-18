"use client";

import { Value } from "@sinclair/typebox/value";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { webSearchData } from "@/lib/validation/chat";

export function WebSearchChip(props: { data: unknown }) {
  const t = useTranslations();
  if (!Value.Check(webSearchData, props.data)) return null;
  const used = props.data.status === "used";
  return (
    <span
      className={cn(
        "mb-1.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-tight",
        used ? "text-muted-foreground" : "border-warning/40 text-warning",
      )}
    >
      <Icon name={used ? "globe" : "globe-lock"} className="size-3 shrink-0" />
      {used ? t("CHAT.WEB_SEARCH.USED") : t("CHAT.WEB_SEARCH.EMPTY")}
    </span>
  );
}
