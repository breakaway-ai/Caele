"use client";

import { useEffect } from "react";

/** Scroll reveals start only after hydration, so the page is visible without JS. */
export function MotionReady() {
  useEffect(() => {
    document.documentElement.dataset.motion = "on";
    return () => {
      delete document.documentElement.dataset.motion;
    };
  }, []);
  return null;
}
