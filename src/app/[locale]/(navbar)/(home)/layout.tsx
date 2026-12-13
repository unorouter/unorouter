import { LanguageProvider } from "@/components/provider/app/language-provider";
import type { ReactNode } from "react";

export default function HomeLayout(props: { children: ReactNode }) {
  return (
    <LanguageProvider scope="(navbar)/(home)">
      {props.children}
    </LanguageProvider>
  );
}
