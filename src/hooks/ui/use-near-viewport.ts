"use client";

import { useEffect, useState } from "react";

// Latches true once the element comes within rootMargin of the viewport. An
// element hidden with display none never intersects, so a section that only
// shows on wide screens never mounts on phones.
export function useNearViewport(
  ref: React.RefObject<Element | null>,
  rootMargin = "600px",
) {
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, near, rootMargin]);

  return near;
}
