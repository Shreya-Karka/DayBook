"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LONG_PRESS_MS, movedBeyondSlop, type Point } from "../calendar-view";

export interface TouchDragHandlers<T> {
  /** The finger has rested long enough: the drag begins. */
  onStart: (item: T, at: Point) => void;
  /** The finger moved while dragging. */
  onMove: (at: Point) => void;
  /** The finger lifted at `at`, or the drag was cancelled (null). */
  onEnd: (at: Point | null) => void;
}

/**
 * Touch dragging for the Calendar on a phone (DB-218). The browser's own
 * drag and drop only answers a mouse, so on a touch screen we run our own:
 * rest a finger on a ticket for a moment, then slide it. A finger that
 * moves sooner is scrolling, and the page scrolls as usual.
 *
 * Returns a handler for each draggable thing's onTouchStart.
 */
export function useTouchDrag<T>(handlers: TouchDragHandlers<T>) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  const stopCurrent = useRef<(() => void) | null>(null);

  // Leaving the screen mid-drag cancels it and removes the listeners.
  useEffect(() => () => stopCurrent.current?.(), []);

  return useCallback((e: React.TouchEvent, item: T) => {
    if (e.touches.length !== 1) return;
    stopCurrent.current?.();
    const first = e.touches[0]!;
    const start: Point = { x: first.clientX, y: first.clientY };
    let last = start;
    let dragging = false;

    const timer = window.setTimeout(() => {
      dragging = true;
      navigator.vibrate?.(10);
      latest.current.onStart(item, last);
    }, LONG_PRESS_MS);

    const move = (ev: TouchEvent) => {
      const touch = ev.touches[0];
      if (!touch) return;
      last = { x: touch.clientX, y: touch.clientY };
      if (dragging) {
        // Keep the page still while the ticket follows the finger.
        ev.preventDefault();
        latest.current.onMove(last);
      } else if (movedBeyondSlop(start, last)) {
        stop(); // A scroll, not a drag.
      }
    };
    const end = (ev: TouchEvent) => {
      const wasDragging = dragging;
      stop();
      if (!wasDragging) return;
      // No tap after a drop, so the ticket doesn't also open.
      if (ev.cancelable) ev.preventDefault();
      latest.current.onEnd(ev.type === "touchcancel" ? null : last);
    };
    // A long press would otherwise open the phone's own menu or select text.
    const noMenu = (ev: Event) => ev.preventDefault();

    function stop() {
      window.clearTimeout(timer);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", end);
      window.removeEventListener("touchcancel", end);
      window.removeEventListener("contextmenu", noMenu);
      dragging = false;
      stopCurrent.current = null;
    }

    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", end);
    window.addEventListener("touchcancel", end);
    window.addEventListener("contextmenu", noMenu);
    stopCurrent.current = () => {
      const wasDragging = dragging;
      stop();
      if (wasDragging) latest.current.onEnd(null);
    };
  }, []);
}

/**
 * True on a device whose main pointer is a mouse or trackpad. Phones and
 * tablets get the touch drag instead of the browser's own, so the two never
 * start together. Starts true, which is right for the server render.
 */
export function useFinePointer(): boolean {
  const [fine, setFine] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(pointer: fine)");
    const update = () => setFine(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return fine;
}
