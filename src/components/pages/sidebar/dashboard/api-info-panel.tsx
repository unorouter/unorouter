"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { Icon } from "@/components/ui/icon";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { useTranslations } from "next-intl";
import { PanelEmpty } from "./panel";

export function ApiInfoPanel() {
  const t = useTranslations();
  const statusQuery = useStatusQuery();
  const status = statusQuery.data;

  if (!status?.api_info_enabled) return null;

  const apiInfo = status?.api_info ?? [];

  return (
    <div className="flex flex-col border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border p-5">
        <Icon name="code" className="h-4 w-4 text-muted-foreground" />
        <span className="font-mono text-sm font-medium text-foreground">
          {t("DASHBOARD.PANEL.API_INFORMATION")}
        </span>
      </div>

      <div className="flex-1">
        {apiInfo.length === 0 ? (
          <PanelEmpty icon="code" label={t("DASHBOARD.PANEL.NO_API_INFO")} />
        ) : (
          <div className="divide-y divide-border">
            {apiInfo.map((entry, i) => (
              <div key={i} className="p-4">
                {entry.route && (
                  <span
                    className="block font-mono text-[10px] tracking-widest uppercase"
                    style={{ color: entry.color || "var(--muted-foreground)" }}
                  >
                    {entry.route}
                  </span>
                )}
                {entry.url && (
                  <div className="mt-2 flex items-center gap-2">
                    <code className="flex-1 overflow-hidden bg-muted px-2 py-1 font-mono text-[11px] text-ellipsis text-foreground">
                      {entry.url}
                    </code>
                    <CopyButton
                      text={entry.url}
                      className="shrink-0 p-1 text-muted-foreground transition-colors hover:text-foreground"
                    />
                  </div>
                )}
                {entry.description && (
                  <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                    {entry.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
