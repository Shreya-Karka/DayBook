import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LONG_PRESS_DELAY, LongPressTracker } from "./long-press";

describe("LongPressTracker", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = (opts: { delay?: number; tolerance?: number } = {}) => {
    const onLongPress = vi.fn();
    return { onLongPress, tracker: new LongPressTracker({ ...opts, onLongPress }) };
  };

  it("fires after the finger stays down for the delay", () => {
    const { tracker, onLongPress } = setup();
    tracker.down({ x: 10, y: 10 }, "touch");
    vi.advanceTimersByTime(LONG_PRESS_DELAY - 1);
    expect(onLongPress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it("does not fire when the finger lifts early (a tap)", () => {
    const { tracker, onLongPress } = setup();
    tracker.down({ x: 0, y: 0 }, "touch");
    vi.advanceTimersByTime(300);
    tracker.cancel();
    vi.advanceTimersByTime(1000);
    expect(onLongPress).not.toHaveBeenCalled();
    expect(tracker.takeClick()).toBe(false);
  });

  it("ignores mouse and pen, which have drag and right-click", () => {
    const { tracker, onLongPress } = setup();
    tracker.down({ x: 0, y: 0 }, "mouse");
    tracker.down({ x: 0, y: 0 }, "pen");
    vi.advanceTimersByTime(2000);
    expect(onLongPress).not.toHaveBeenCalled();
    expect(tracker.waiting).toBe(false);
  });

  it("stops waiting when the finger moves past the tolerance (a scroll)", () => {
    const { tracker, onLongPress } = setup({ tolerance: 10 });
    tracker.down({ x: 0, y: 0 }, "touch");
    tracker.move({ x: 0, y: 11 });
    vi.advanceTimersByTime(1000);
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it("keeps waiting through a small wobble inside the tolerance", () => {
    const { tracker, onLongPress } = setup({ tolerance: 10 });
    tracker.down({ x: 0, y: 0 }, "touch");
    tracker.move({ x: 6, y: 8 }); // exactly 10px away
    vi.advanceTimersByTime(LONG_PRESS_DELAY);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it("swallows exactly one click after a long press", () => {
    const { tracker } = setup();
    tracker.down({ x: 0, y: 0 }, "touch");
    vi.advanceTimersByTime(LONG_PRESS_DELAY);
    expect(tracker.takeClick()).toBe(true);
    expect(tracker.takeClick()).toBe(false);
  });

  it("a new press clears a click left over from an earlier long press", () => {
    const { tracker } = setup();
    tracker.down({ x: 0, y: 0 }, "touch");
    vi.advanceTimersByTime(LONG_PRESS_DELAY);
    tracker.down({ x: 0, y: 0 }, "touch");
    tracker.cancel();
    expect(tracker.takeClick()).toBe(false);
  });

  it("a second finger restarts the wait instead of firing twice", () => {
    const { tracker, onLongPress } = setup();
    tracker.down({ x: 0, y: 0 }, "touch");
    vi.advanceTimersByTime(300);
    tracker.down({ x: 50, y: 50 }, "touch");
    vi.advanceTimersByTime(300);
    expect(onLongPress).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it("uses a custom delay", () => {
    const { tracker, onLongPress } = setup({ delay: 200 });
    tracker.down({ x: 0, y: 0 }, "touch");
    vi.advanceTimersByTime(200);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it("moving after it fired does nothing", () => {
    const { tracker, onLongPress } = setup();
    tracker.down({ x: 0, y: 0 }, "touch");
    vi.advanceTimersByTime(LONG_PRESS_DELAY);
    tracker.move({ x: 100, y: 100 });
    expect(onLongPress).toHaveBeenCalledOnce();
    expect(tracker.takeClick()).toBe(true);
  });
});
