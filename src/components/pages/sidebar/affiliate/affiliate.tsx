"use client";

import { SidebarPageHeader } from "@/components/elements/content/sidebar-page-header";
import { BadgeGenerator } from "@/components/elements/badge/badge-generator";
import { StatItem } from "@/components/elements/stat-item";
import { PageContent } from "@/components/layout/sidebar/sidebar-layout";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useAffiliateInviteesQuery } from "@/hooks/billing/affiliate-hook";
import { renderQuota } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { copyText } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CommissionsTab } from "./commissions-tab";
import { InviteesTab } from "./invitees-tab";
import { PartnerProgram } from "./partner-program";
import { TransferDialog } from "./transfer-dialog";

export function Affiliate() {
  const t = useTranslations();
  const authQuery = useAuthQuery();
  const inviteesQuery = useAffiliateInviteesQuery({ p: 1, page_size: 1 });
  const [transferOpen, setTransferOpen] = useState(false);

  const user = authQuery.data;
  const isLoading = authQuery.isLoading;
  const affCode = user?.aff_code ?? "";
  const pendingQuota = user?.aff_quota ?? 0;
  const totalEarned = user?.aff_history_quota ?? 0;
  const inviteCount = inviteesQuery.data?.total ?? 0;
  // aff_count only counts invitees that have paid a commission
  const payingCount = user?.aff_count ?? 0;
  const commissionRate = user?.aff_commission_rate ?? 0;
  const maxRecharges = user?.aff_commission_max_recharges ?? 0;

  const inviteLink = affCode ? `${env.appUrl}/register?aff=${affCode}` : "";

  function handleCopyLink() {
    if (!inviteLink) return;
    void copyText(t, inviteLink, t("AFFILIATE.LINK_COPIED"));
  }

  function handleCopyCode() {
    if (!affCode) return;
    void copyText(t, affCode, t("AFFILIATE.CODE_COPIED"));
  }

  return (
    <PageContent>
      <SidebarPageHeader
        className="mb-6"
        eyebrow={t("AFFILIATE.TITLE")}
        title={t("AFFILIATE.TITLE")}
        description={t("AFFILIATE.DESCRIPTION")}
      />

      <PartnerProgram />

      <div className="mb-6 grid grid-cols-2 gap-px bg-border md:grid-cols-5">
        {(
          [
            ["AFFILIATE.COMMISSION_RATE", `${commissionRate}%`, "percent", 4],
            [
              "AFFILIATE.MAX_RECHARGES",
              maxRecharges === 0 ? t("AFFILIATE.UNLIMITED") : maxRecharges,
              "repeat",
              5,
            ],
            [
              "AFFILIATE.PENDING_EARNINGS",
              renderQuota(pendingQuota),
              "wallet",
              2,
            ],
            [
              "AFFILIATE.TOTAL_EARNED",
              renderQuota(totalEarned),
              "dollar-sign",
              3,
            ],
          ] as const
        ).map((stat) => (
          <div
            key={stat[0]}
            className="flex flex-col border-border bg-background p-5"
          >
            <StatItem
              label={t(stat[0])}
              value={stat[1]}
              icon={<Icon name={stat[2]} className="h-4 w-4" />}
              isLoading={isLoading}
              accentColor={`var(--chart-${stat[3]})`}
            />
          </div>
        ))}
        <div className="col-span-2 flex flex-col border-border bg-background p-5 md:col-span-1">
          <StatItem
            label={t("AFFILIATE.INVITE_COUNT")}
            value={inviteCount}
            icon={<Icon name="users" className="h-4 w-4" />}
            isLoading={isLoading || inviteesQuery.isLoading}
            trend={
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {t("AFFILIATE.PAYING_COUNT", { count: payingCount })}
              </span>
            }
            accentColor="var(--chart-1)"
          />
        </div>
      </div>

      {/* Left: How It Works + Invite/Transfer | Right: Badge Generator */}
      <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <div className="border border-border p-5">
            <span className="mb-3 block font-mono text-[10px] font-medium tracking-widest text-muted-foreground uppercase">
              {t("AFFILIATE.HOW_IT_WORKS")}
            </span>
            <div className="flex flex-col gap-3">
              {([1, 2, 3] as const).map((n) => (
                <div key={n} className="flex gap-3">
                  <div
                    className="flex h-6 w-6 shrink-0 items-center justify-center font-mono text-xs font-bold"
                    style={{ color: `var(--chart-${n})` }}
                  >
                    0{n}
                  </div>
                  <div>
                    <span className="block text-sm font-medium text-foreground">
                      {t(`AFFILIATE.STEPS.${n}.TITLE`)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {t(`AFFILIATE.STEPS.${n}.DESC`)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
              <Icon
                name="info"
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden
              />
              <span>{t("AFFILIATE.SELF_INVITE_NOTICE")}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-px border border-border">
            <div className="p-5">
              <span className="mb-3 block font-mono text-[10px] font-medium tracking-widest text-muted-foreground uppercase">
                {t("AFFILIATE.INVITE_LINK")}
              </span>
              <div className="flex items-center gap-2">
                <div className="flex min-w-0 flex-1 items-center overflow-hidden bg-muted px-3 py-2">
                  <code className="truncate font-mono text-xs text-foreground">
                    {inviteLink || "-"}
                  </code>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                  disabled={!inviteLink}
                >
                  <Icon
                    name="copy"
                    data-icon="inline-start"
                    className="h-3.5 w-3.5"
                  />
                  {t("AFFILIATE.COPY_LINK")}
                </Button>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <span className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                  {t("AFFILIATE.YOUR_CODE")}
                </span>
                <code className="bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
                  {affCode || "-"}
                </code>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={handleCopyCode}
                  disabled={!affCode}
                >
                  <Icon name="copy" className="h-3 w-3" />
                </Button>
              </div>
            </div>
            <div className="border-t border-border p-5">
              <span className="mb-3 block font-mono text-[10px] font-medium tracking-widest text-muted-foreground uppercase">
                {t("AFFILIATE.TRANSFER.SECTION")}
              </span>
              <p className="mb-3 text-xs text-muted-foreground">
                {t("AFFILIATE.TRANSFER.DESC")}
              </p>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                  {renderQuota(pendingQuota)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t("AFFILIATE.AVAILABLE")}
                </span>
              </div>
              <Button
                size="sm"
                className="mt-3"
                onClick={() => setTransferOpen(true)}
                disabled={pendingQuota <= 0}
              >
                <Icon
                  name="arrow-right-left"
                  data-icon="inline-start"
                  className="h-3.5 w-3.5"
                />
                {t("AFFILIATE.TRANSFER.TO_BALANCE")}
              </Button>
            </div>
          </div>
        </div>

        <BadgeGenerator defaultType="referral" refCode={affCode} />
      </div>

      <Tabs defaultValue="invitees">
        <TabsList variant="line">
          <TabsTrigger value="invitees">
            <Icon name="users" className="h-3.5 w-3.5" />
            {t("AFFILIATE.TAB_INVITEES")}
          </TabsTrigger>
          <TabsTrigger value="commissions">
            <Icon name="gift" className="h-3.5 w-3.5" />
            {t("AFFILIATE.TAB_COMMISSIONS")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="invitees">
          <InviteesTab />
        </TabsContent>
        <TabsContent value="commissions">
          <CommissionsTab />
        </TabsContent>
      </Tabs>

      <TransferDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        pendingQuota={pendingQuota}
      />
    </PageContent>
  );
}
