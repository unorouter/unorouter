"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { loadPreviewFont } from "@/lib/theme/font-links";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

export type PickerOption = {
  value: string;
  label: string;
  swatch?: string;
  // A self-hosted theme font; the label loads and renders in it once scrolled
  // into view, so opening the menu does not fetch every font file at once.
  font?: { id: string; family: string };
};

type Props = {
  label: string;
  value: string | undefined;
  valueLabel: string;
  options: PickerOption[];
  onValueChange: (value: string) => void;
  rightAdornment?: React.ReactNode;
};

export function Picker(props: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "ring-foreground/10 relative w-full shrink-0 touch-manipulation rounded-lg px-3 py-2 text-left ring-1 select-none",
          "hover:bg-muted focus-visible:ring-foreground/50 focus-visible:outline-none",
          "data-[state=open]:bg-muted",
        )}
      >
        <div className="flex flex-col justify-start">
          <div className="text-xs text-muted-foreground">{props.label}</div>
          <div className="truncate text-sm font-medium text-foreground">
            {props.valueLabel}
          </div>
        </div>
        {props.rightAdornment && (
          <div className="pointer-events-none absolute top-1/2 right-3 flex size-4 -translate-y-1/2 items-center justify-center select-none">
            {props.rightAdornment}
          </div>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="min-w-44"
      >
        <DropdownMenuRadioGroup
          value={props.value ?? ""}
          onValueChange={props.onValueChange}
        >
          {props.options.map((opt) => (
            <DropdownMenuRadioItem key={opt.value} value={opt.value}>
              {opt.swatch && (
                <span
                  className="size-3.5 shrink-0 rounded-full ring-1 ring-foreground/10"
                  style={{ backgroundColor: opt.swatch }}
                />
              )}
              {opt.font ? (
                <FontPreviewLabel label={opt.label} font={opt.font} />
              ) : (
                <span className="truncate">{opt.label}</span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function FontPreviewLabel(props: {
  label: string;
  font: { id: string; family: string };
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      loadPreviewFont(props.font.id);
      setVisible(true);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [visible, props.font.id]);
  return (
    <span
      ref={ref}
      className="truncate"
      style={visible ? { fontFamily: `"${props.font.family}"` } : undefined}
    >
      {props.label}
    </span>
  );
}

export function ColorSwatch(props: { value: string }) {
  return (
    <span
      className="size-4 rounded-full ring-1 ring-foreground/15"
      style={{ backgroundColor: props.value }}
    />
  );
}
