"use client";

import { useEffect, useRef } from "react";
import { LongPressTracker, type LongPressOptions } from "./long-press";

/**
 * Tap and hold on a touch screen (DB-37). Spread `handlers` on the element
 * and call `takeClick()` first in its click handler: it is true once right
 * after a long press, so that press doesn't also count as a tap.
 */
export function useLongPress(
  onLongPress: () => void,
  options: Omit<LongPressOptions, "onLongPress"> = {},
) {
  const callback = useRef(onLongPress);
  useEffect(() => {
    callback.current = onLongPress;
  }, [onLongPress]);

  const tracker = useRef<LongPressTracker | null>(null);
  tracker.current ??= new LongPressTracker({ ...options, onLongPress: () => callback.current() });
  const lastPointer = useRef("mouse");

  useEffect(() => () => tracker.current?.cancel(), []);

  const t = tracker.current;
  return {
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        lastPointer.current = e.pointerType;
        t.down({ x: e.clientX, y: e.clientY }, e.pointerType);
      },
      onPointerMove: (e: React.PointerEvent) => t.move({ x: e.clientX, y: e.clientY }),
      onPointerUp: () => t.cancel(),
      onPointerCancel: () => t.cancel(),
      onPointerLeave: () => t.cancel(),
      // Phones open their own copy/share menu on a long press; ours replaces it.
      onContextMenu: (e: React.MouseEvent) => {
        if (lastPointer.current === "touch") e.preventDefault();
      },
    },
    takeClick: () => t.takeClick(),
  };
}
