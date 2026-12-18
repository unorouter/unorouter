"use client";

import { SmartImage } from "@/components/ui/smart-image";
import { useSessionQuery } from "@/hooks/ai/image-hook";
import { dayjs } from "@/lib/utils/format/date";
import { renderQuota } from "@/lib/utils/format/number";
import { snapshotModelLabel } from "../image-constants";
import { useImageNav } from "../image-nav";

const PARAM_LABELS = [
  ["steps", "IMAGE.PARAM_STEPS"],
  ["cfg", "IMAGE.PARAM_CFG"],
  ["guidance", "IMAGE.PARAM_GUIDANCE"],
  ["seed", "IMAGE.PARAM_SEED"],
] as const;
import { useTranslations } from "next-intl";
import { Fragment } from "react";

export function RecentStrip() {
  const t = useTranslations();
  const nav = useImageNav();
  const query = useSessionQuery(nav.sessionId);
  const snapshots = query.data?.snapshots ?? [];

  if (!nav.sessionId || snapshots.length === 0) return null;

  const fmtDateTime = (when: Date | string | number | null | undefined) => {
    if (!when) return "";
    const d = dayjs(when);
    const now = dayjs();
    if (d.isSame(now, "day")) return d.format("HH:mm");
    return d.format(d.isSame(now, "year") ? "MMM D HH:mm" : "MMM D YYYY HH:mm");
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">
        {t("IMAGE.SESSION_SNAPSHOTS")}
      </p>
      <div className="flex max-h-96 thin-scrollbar flex-col gap-2 overflow-y-auto pr-1">
        {snapshots.map((snap) => {
          const images = snap.images;
          const firstImage = images[0];
          const extra = images.length > 1 ? images.length - 1 : 0;
          const isActive = nav.snapshotId === snap.id;
          const params = snap.params;
          return (
            <button
              key={snap.id}
              type="button"
              title={snap.prompt}
              onClick={() => nav.showSnapshot(snap.id)}
              className={
                "flex w-full items-center gap-3 rounded-md bg-muted p-2 text-left ring-offset-background transition-colors " +
                (isActive ? "ring-2 ring-ring" : "hover:ring-1 hover:ring-ring")
              }
            >
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded bg-background">
                {firstImage?.src ? (
                  <SmartImage
                    src={firstImage.src}
                    alt={snap.prompt}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground">
                    {snap.status === "failure" ? "!" : (snap.progress ?? "?")}
                  </div>
                )}
                {extra > 0 && (
                  <span className="absolute right-1 bottom-1 rounded bg-background/80 px-1 text-[10px] font-medium text-foreground">
                    +{extra}
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm">{snap.prompt}</span>
                <span className="text-xs text-muted-foreground">
                  {snapshotModelLabel(snap.model, snap.extraParams)}
                  {PARAM_LABELS.map(([key, label]) =>
                    params?.[key] === undefined ? null : (
                      <Fragment key={key}>
                        {" / "}
                        {t(label)} {params[key]}
                      </Fragment>
                    ),
                  )}
                  {snap.costQuota != null && (
                    <>
                      {" / "}
                      {/* Three decimals: GPU-time prices differ below two. */}
                      <span className="text-foreground tabular-nums">
                        {renderQuota(snap.costQuota, 3)}
                      </span>
                    </>
                  )}
                  {snap.createdAt && (
                    <>
                      {" / "}
                      {fmtDateTime(snap.createdAt)}
                    </>
                  )}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
