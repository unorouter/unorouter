"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { useTranslations } from "next-intl";
import type { ComparePreset } from "./compare-presets";

export function PresetCards(props: {
  presets: ComparePreset[];
  onSelect: (names: string[]) => void;
}) {
  const t = useTranslations();
  const copy = {
    flagship: {
      title: t("MODELS.COMPARE.PRESET_FLAGSHIP"),
      desc: t("MODELS.COMPARE.PRESET_FLAGSHIP_DESC"),
    },
    affordable: {
      title: t("MODELS.COMPARE.PRESET_AFFORDABLE"),
      desc: t("MODELS.COMPARE.PRESET_AFFORDABLE_DESC"),
    },
    code: {
      title: t("MODELS.COMPARE.PRESET_CODE"),
      desc: t("MODELS.COMPARE.PRESET_CODE_DESC"),
    },
    image: {
      title: t("MODELS.COMPARE.PRESET_IMAGE"),
      desc: t("MODELS.COMPARE.PRESET_IMAGE_DESC"),
    },
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {props.presets.map((preset) => (
        <button
          key={preset.key}
          type="button"
          onClick={() => props.onSelect(preset.models.map((m) => m.name))}
          className="flex flex-col gap-3 rounded-lg border border-border p-4 text-left transition-colors hover:border-primary/50"
        >
          <div className="flex -space-x-1.5">
            {preset.models.map((m) => (
              <span
                key={m.name}
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-muted"
              >
                <VendorIcon vendor={m.vendor} size={16} />
              </span>
            ))}
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <span className="font-medium">{copy[preset.key].title}</span>
            <span className="line-clamp-2 text-xs text-muted-foreground">
              {copy[preset.key].desc}
            </span>
          </div>
          <span className="truncate border-t border-border/60 pt-2 font-mono text-xs text-muted-foreground/70">
            {preset.models.map((m) => m.name).join(", ")}
          </span>
        </button>
      ))}
    </div>
  );
}
