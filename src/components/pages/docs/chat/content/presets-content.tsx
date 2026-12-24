import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { docKey } from "../../doc-template";
import {
  DocImage,
  DocSection,
  DocTable,
} from "@/components/pages/docs/doc-parts";

const P = "DOCS_CHAT.PRESETS";

export async function PresetsContent() {
  const t = await getTranslations();
  const k = (leaf: string) => t(docKey(P, leaf), APP_VALUES);

  return (
    <>
      <DocSection id="sampling" title={k("H_SAMPLING")}>
        <p>{k("P_SAMPLING_1")}</p>
        <DocImage
          src="/images/docs/chat-preset-editor.webp"
          alt={k("ALT_EDITOR")}
          width={1290}
          height={1170}
        />
        <p>{k("P_SAMPLING_2")}</p>
      </DocSection>
      <DocSection id="behavior" title={k("H_BEHAVIOR")}>
        <p>{k("P_BEHAVIOR_1")}</p>
        <DocTable
          headers={[k("TH_TOGGLE"), k("TH_EFFECT")]}
          rows={[
            [t("RP.PRESET_NO_SYSTEM_ROLE"), k("B_NO_SYSTEM_ROLE")],
            [t("RP.PRESET_FORCE_ALTERNATE_ROLES"), k("B_FORCE_ALTERNATE")],
            [t("RP.PRESET_MUST_START_WITH_USER"), k("B_USER_FIRST")],
            [t("RP.PRESET_GEMINI_BLOCK_OFF"), k("B_GEMINI_BLOCK_OFF")],
            [t("RP.PRESET_DISABLE_CACHING"), k("B_DISABLE_CACHING")],
            [t("RP.PRESET_KEEP_REASONING"), k("B_KEEP_REASONING")],
            [t("RP.PRESET_KEEP_SYSTEM_ROLES"), k("B_KEEP_SYSTEM_ROLES")],
            [t("RP.PRESET_STREAMING"), k("B_STREAMING")],
            [t("RP.PRESET_SHOW_REASONING"), k("B_SHOW_REASONING")],
          ]}
        />
      </DocSection>
      <DocSection id="prompts" title={k("H_PROMPTS")}>
        <p>{k("P_PROMPTS_1")}</p>
        <p>{k("P_PROMPTS_2")}</p>
        <p>{k("P_PROMPTS_3")}</p>
      </DocSection>
      <DocSection id="default" title={k("H_DEFAULT")}>
        <p>{k("P_DEFAULT_1")}</p>
      </DocSection>
    </>
  );
}
