"use client";

import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/config/icons/icon-map";

export function PanelEmpty(props: { icon: IconName; label: string }) {
  return (
    <div className="flex h-32 flex-col items-center justify-center gap-2">
      <Icon
        name={props.icon}
        className="h-8 w-8 text-muted-foreground opacity-20"
      />
      <span className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
        {props.label}
      </span>
    </div>
  );
}
