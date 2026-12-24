"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CREEM_PARTNER_JOIN_URL,
  PARTNER_CODE_KEY,
} from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { copyText } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

const PARTNER_CODE_PATTERN = /^[A-Za-z0-9-]{4,64}$/;

export function PartnerProgram() {
  const t = useTranslations();
  const inputId = useId();
  const [code, setCode] = useState("");

  const trimmed = code.trim();
  const partnerLink = PARTNER_CODE_PATTERN.test(trimmed)
    ? `${env.appUrl}/?${PARTNER_CODE_KEY}=${trimmed}`
    : "";

  function handleCopyLink() {
    if (!partnerLink) return;
    void copyText(t, partnerLink, t("AFFILIATE.PARTNER.LINK_COPIED"));
  }

  return (
    <section className="mb-6 border border-border p-5">
      <span className="mb-3 block font-mono text-[10px] font-medium tracking-widest text-muted-foreground uppercase">
        {t("AFFILIATE.PARTNER.TITLE")}
      </span>
      <p className="mb-5 text-sm text-foreground">
        {t("AFFILIATE.PARTNER.LEAD")}
      </p>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <ol className="flex flex-col gap-4">
          <li className="flex gap-3">
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center font-mono text-xs font-bold"
              style={{ color: "var(--chart-1)" }}
            >
              01
            </div>
            <a
              href={CREEM_PARTNER_JOIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              {t("AFFILIATE.PARTNER.STEP_APPLY")}
              <Icon
                name="external-link"
                data-icon="inline-end"
                className="h-3.5 w-3.5"
                aria-hidden
              />
            </a>
          </li>
          <li className="flex gap-3">
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center font-mono text-xs font-bold"
              style={{ color: "var(--chart-2)" }}
            >
              02
            </div>
            <span className="text-sm text-foreground">
              {t("AFFILIATE.PARTNER.STEP_CODE")}
            </span>
          </li>
          <li className="flex gap-3">
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center font-mono text-xs font-bold"
              style={{ color: "var(--chart-3)" }}
            >
              03
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Label htmlFor={inputId} className="text-sm text-foreground">
                {t("AFFILIATE.PARTNER.STEP_LINK")}
              </Label>
              <Input
                id={inputId}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t("AFFILIATE.PARTNER.CODE_PLACEHOLDER")}
                autoComplete="off"
                spellCheck={false}
              />
              {partnerLink && (
                <div className="flex items-center gap-2">
                  <div className="flex min-w-0 flex-1 items-center overflow-hidden bg-muted px-3 py-2">
                    <code className="truncate font-mono text-xs text-foreground">
                      {partnerLink}
                    </code>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleCopyLink}>
                    <Icon
                      name="copy"
                      data-icon="inline-start"
                      className="h-3.5 w-3.5"
                    />
                    {t("AFFILIATE.COPY_LINK")}
                  </Button>
                </div>
              )}
            </div>
          </li>
        </ol>

        <div className="flex flex-col gap-5">
          <div>
            <span className="mb-2 block font-mono text-[10px] font-medium tracking-widest text-muted-foreground uppercase">
              {t("AFFILIATE.PARTNER.HOW_TITLE")}
            </span>
            <ul className="flex list-disc flex-col gap-1.5 pl-4 text-xs text-muted-foreground">
              <li>{t("AFFILIATE.PARTNER.HOW.ELIGIBILITY")}</li>
              <li>{t("AFFILIATE.PARTNER.HOW.CAP")}</li>
              <li>{t("AFFILIATE.PARTNER.HOW.PAYOUT")}</li>
              <li>{t("AFFILIATE.PARTNER.HOW.INVITE_PRIORITY")}</li>
            </ul>
          </div>
          <div>
            <span className="mb-2 block font-mono text-[10px] font-medium tracking-widest text-muted-foreground uppercase">
              {t("AFFILIATE.PARTNER.RULES_TITLE")}
            </span>
            <ul className="flex list-disc flex-col gap-1.5 pl-4 text-xs text-muted-foreground">
              <li>{t("AFFILIATE.PARTNER.RULES.SELF")}</li>
              <li>{t("AFFILIATE.PARTNER.RULES.BRAND_ADS")}</li>
              <li>{t("AFFILIATE.PARTNER.RULES.SPAM")}</li>
              <li>{t("AFFILIATE.PARTNER.RULES.CLAIMS")}</li>
              <li>{t("AFFILIATE.PARTNER.RULES.REVERSAL")}</li>
              <li>{t("AFFILIATE.PARTNER.RULES.FORFEIT")}</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
