/**
 * Tap and hold, for touch screens (DB-37). A finger that stays down for
 * `delay` ms without moving more than `tolerance` px counts as a long press.
 * The click the browser sends when the finger lifts is then swallowed, so a
 * long press never also counts as a tap.
 *
 * Kept free of React and the DOM so it can be tested with fake timers. The
 * hook in useLongPress.ts wires it to pointer events.
 */
export interface LongPressOptions {
  /** How long the finger has to stay down, in ms. */
  delay?: number;
  /** How far the finger may drift, in px, before it counts as a scroll. */
  tolerance?: number;
  onLongPress: () => void;
}

export const LONG_PRESS_DELAY = 500;
export const LONG_PRESS_TOLERANCE = 10;

export interface PointerPoint {
  x: number;
  y: number;
}

export class LongPressTracker {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private start: PointerPoint | null = null;
  private fired = false;
  private readonly delay: number;
  private readonly tolerance: number;

  constructor(private readonly options: LongPressOptions) {
    this.delay = options.delay ?? LONG_PRESS_DELAY;
    this.tolerance = options.tolerance ?? LONG_PRESS_TOLERANCE;
  }

  /** A finger went down. Mouse and pen are ignored: they have drag and right-click. */
  down(point: PointerPoint, pointerType: string): void {
    this.cancel();
    this.fired = false;
    if (pointerType !== "touch") return;
    this.start = point;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.start = null;
      this.fired = true;
      this.options.onLongPress();
    }, this.delay);
  }

  /** The finger moved. Too far means the person is scrolling, so stop waiting. */
  move(point: PointerPoint): void {
    if (!this.start) return;
    if (Math.hypot(point.x - this.start.x, point.y - this.start.y) > this.tolerance) this.cancel();
  }

  /** The finger lifted, left the card, or the browser took over the gesture. */
  cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.start = null;
  }

  /**
   * Call from the click handler. True once after a long press, so the
   * handler can ignore the click that follows it.
   */
  takeClick(): boolean {
    const fired = this.fired;
    this.fired = false;
    return fired;
  }

  get waiting(): boolean {
    return this.timer !== null;
  }
}
