"use client";

import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/config/icons/icon-map";
import type { ReactNode } from "react";

type SectionCardProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  action?: ReactNode;
  children: ReactNode;
};

export function SectionCard(props: SectionCardProps) {
  return (
    <div className="flex min-w-0 flex-col border border-border bg-card">
      <div className="flex items-start gap-3 border-b border-border p-5">
        {props.icon && (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center border border-border text-muted-foreground">
            <Icon name={props.icon} className="h-3.5 w-3.5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">
            {props.title}
          </span>
          {props.subtitle && (
            <span className="block text-xs text-muted-foreground">
              {props.subtitle}
            </span>
          )}
        </div>
        {props.action}
      </div>
      <div className="flex flex-1 flex-col">{props.children}</div>
    </div>
  );
}
