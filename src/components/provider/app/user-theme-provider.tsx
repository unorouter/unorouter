"use client";

import {
  buildBackgroundCss,
  buildThemeCss,
  themeFontHrefs,
} from "@/lib/theme/build-css";
import { syncThemeFontLinks } from "@/lib/theme/font-links";
import { themeBackgroundAtoms, userThemeAtom } from "@/lib/theme/theme-store";
import { useAtomValue } from "jotai";
import { useEffect } from "react";

const BG_STYLE_ID = "user-theme-bg";

export function UserThemeProvider(props: { children: React.ReactNode }) {
  const theme = useAtomValue(userThemeAtom);
  const appImage = useAtomValue(themeBackgroundAtoms.app);
  const chatImage = useAtomValue(themeBackgroundAtoms.chat);
  const imageImage = useAtomValue(themeBackgroundAtoms.image);

  // The layout already renders this same CSS from the cookie, so the mount pass
  // rewrites an identical string. It stays because the atom is the live source
  // for customizer edits, which must repaint without a reload.
  useEffect(() => {
    const themeEl = document.getElementById("user-theme");
    if (themeEl) themeEl.textContent = buildThemeCss(theme);
  }, [theme]);

  useEffect(() => {
    syncThemeFontLinks(themeFontHrefs(theme));
  }, [theme]);

  useEffect(() => {
    let el = document.getElementById(BG_STYLE_ID);
    if (!el) {
      el = document.createElement("style");
      el.id = BG_STYLE_ID;
      document.head.appendChild(el);
    }
    const css = buildBackgroundCss(theme, {
      app: appImage ?? undefined,
      chat: chatImage ?? undefined,
      image: imageImage ?? undefined,
    });
    el.textContent = css;
    document.documentElement.toggleAttribute("data-bg-active", Boolean(css));
  }, [theme, appImage, chatImage, imageImage]);

  return <>{props.children}</>;
}
