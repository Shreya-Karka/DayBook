"use client";

import { MotionConfig } from "framer-motion";

/**
 * Follows the device's "reduce motion" setting for every framer-motion
 * animation (panel slide, toasts, dialogs, menus). CSS animations are already
 * cut by the prefers-reduced-motion rule in globals.css; this covers the ones
 * driven from JavaScript (DB-160).
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
