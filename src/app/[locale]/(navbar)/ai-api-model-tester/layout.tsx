import { LanguageProvider } from "@/components/provider/app/language-provider";
import { TesterShell } from "@/components/pages/navbar/model-tester/run/tester-shell";
import type { ReactNode } from "react";

export default async function ModelTesterLayout(props: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <LanguageProvider scope="(navbar)/ai-api-model-tester">
      return <TesterShell>{props.children}</TesterShell>
      return{" "}
    </LanguageProvider>
  );
}
