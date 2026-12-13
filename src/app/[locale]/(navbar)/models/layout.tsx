import { LanguageProvider } from "@/components/provider/app/language-provider";
import type { ReactNode } from "react";

export default function ModelsLayout(props: { children: ReactNode }) {
  return (
    <LanguageProvider scope="(navbar)/models">
      {props.children}
    </LanguageProvider>
  );
}
