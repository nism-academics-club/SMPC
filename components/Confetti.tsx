"use client";

import { useEffect } from "react";

/** Fires a celebratory confetti burst once, unless the visitor prefers reduced motion. */
export function Confetti({ delayMs = 300 }: { delayMs?: number }) {
  useEffect(() => {
    const t = window.setTimeout(() => {
      void import("canvas-confetti").then(({ default: confetti }) => {
        const fire = (ratio: number, opts: Record<string, unknown>) =>
          confetti({
            origin: { y: 0.7 },
            colors: ["#0F8B8D", "#14B8B5", "#A7F3D0", "#FBBF24", "#ffffff"],
            particleCount: Math.floor(220 * ratio),
            disableForReducedMotion: true,
            ...opts,
          });
        fire(0.25, { spread: 26, startVelocity: 55 });
        fire(0.2, { spread: 60 });
        fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
        fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 });
        fire(0.1, { spread: 120, startVelocity: 45 });
      });
    }, delayMs);
    return () => window.clearTimeout(t);
  }, [delayMs]);
  return null;
}
