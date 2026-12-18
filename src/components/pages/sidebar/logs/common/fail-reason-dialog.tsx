"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { copyText } from "@/lib/utils/client";
import { useTranslations } from "next-intl";

export function FailReasonDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  failReason: string;
}) {
  const t = useTranslations();
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("LOGS.DRAWING.FAIL_REASON")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2 rounded-md border border-border/40 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs tracking-wider text-muted-foreground uppercase">
              {t("LOGS.DRAWING.ERROR_DETAILS")}
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => {
                void copyText(
                  t,
                  props.failReason,
                  t("COMMON.COPIED_CLIPBOARD"),
                );
              }}
            >
              <Icon name="copy" className="size-3" />
              {t("LOGS.DRAWING.COPY")}
            </button>
          </div>
          <p className="text-sm wrap-break-word whitespace-pre-wrap text-foreground">
            {props.failReason}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
