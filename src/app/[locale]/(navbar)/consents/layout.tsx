import { LanguageProvider } from "@/components/provider/app/language-provider";
import type { ReactNode } from "react";

export default function ConsentsLayout(props: { children: ReactNode }) {
  return (
    <LanguageProvider scope="(navbar)/consents">
      {props.children}
    </LanguageProvider>
  );
}
