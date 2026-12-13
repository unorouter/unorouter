"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const StreakCanvas = dynamic(
  () => import("./streak-canvas").then((m) => m.StreakCanvas),
  { ssr: false },
);

// A per frame canvas loop started during hydration competed with the first
// input, so it waits until the page has loaded and the main thread is idle.
export function StreakCanvasLazy() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancel = () => {};
    const start = () => {
      if ("requestIdleCallback" in window) {
        const id = window.requestIdleCallback(() => setReady(true), {
          timeout: 3000,
        });
        cancel = () => window.cancelIdleCallback(id);
      } else {
        const id = setTimeout(() => setReady(true), 1500);
        cancel = () => clearTimeout(id);
      }
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      cancel();
    };
  }, []);

  return ready ? <StreakCanvas /> : null;
}
