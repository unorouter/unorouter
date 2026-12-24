import {
  DocAppLink,
  DocSection,
  DocWarning,
} from "@/components/pages/docs/doc-parts";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { docKey } from "../../doc-template";

const P = "DOCS_PLATFORM.PARTNER_PROGRAM";

const CREEM_JOIN_URL = "https://affiliates.creem.io/join/unorouter";

export async function PartnerProgramContent() {
  const t = await getTranslations();
  const k = (leaf: string) => t(docKey(P, leaf), APP_VALUES);

  return (
    <>
      <p className="mt-12 text-sm text-muted-foreground">{k("P_INTRO")}</p>
      <DocSection id="how-to-join" title={k("H_HOW_TO_JOIN")}>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            {k("STEP_1_PRE")}
            <a
              href={CREEM_JOIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              {k("STEP_1_LINK")}
            </a>
            {k("STEP_1_POST")}
          </li>
          <li>{k("STEP_2")}</li>
          <li>
            {k("STEP_3_PRE")}
            <DocAppLink href="/affiliate">{k("STEP_3_LINK")}</DocAppLink>
            {k("STEP_3_POST")}
          </li>
        </ol>
      </DocSection>
      <DocSection id="what-counts" title={k("H_WHAT_COUNTS")}>
        <p>{k("P_COUNTS_1")}</p>
        <p>{k("P_COUNTS_2")}</p>
        <DocWarning>
          <p>{k("W_COUNTS")}</p>
        </DocWarning>
      </DocSection>
      <DocSection
        id="when-commission-starts"
        title={k("H_WHEN_COMMISSION_STARTS")}
      >
        <ul className="list-disc space-y-2 pl-5">
          <li>{k("L_START_1")}</li>
          <li>{k("L_START_2")}</li>
          <li>{k("L_START_3")}</li>
          <li>{k("L_START_4")}</li>
        </ul>
      </DocSection>
      <DocSection id="payouts" title={k("H_PAYOUTS")}>
        <ul className="list-disc space-y-2 pl-5">
          <li>{k("L_PAYOUT_1")}</li>
          <li>{k("L_PAYOUT_2")}</li>
          <li>{k("L_PAYOUT_3")}</li>
          <li>{k("L_PAYOUT_4")}</li>
        </ul>
      </DocSection>
      <DocSection id="rules" title={k("H_RULES")}>
        <ul className="list-disc space-y-2 pl-5">
          <li>{k("L_RULE_1")}</li>
          <li>{k("L_RULE_2")}</li>
          <li>{k("L_RULE_3")}</li>
          <li>{k("L_RULE_4")}</li>
          <li>{k("L_RULE_5")}</li>
        </ul>
      </DocSection>
      <DocSection id="partner-or-invite" title={k("H_PARTNER_OR_INVITE")}>
        <p>{k("P_PARTNER_OR_INVITE")}</p>
      </DocSection>
    </>
  );
}
