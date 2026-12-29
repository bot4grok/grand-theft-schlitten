import { describe, expect, it } from "vitest";
import { START_SECONDS, formatTime } from "../src/core/config";
import {
  applyCrash,
  applyDelivery,
  createScoreState,
  tickTimer,
} from "../src/core/scoring";

describe("timer and scoring", () => {
  it("starts at 3:00 and does not tick while paused", () => {
    const s = createScoreState();
    expect(s.timeLeft).toBe(START_SECONDS);
    tickTimer(s, 10, true);
    expect(s.timeLeft).toBe(START_SECONDS);
    tickTimer(s, 2.5, false);
    expect(s.timeLeft).toBe(START_SECONDS - 2.5);
  });

  it("adds time and combo points on delivery, and resets combo when slow", () => {
    const s = createScoreState();
    const first = applyDelivery(s, 40, null);
    expect(first.timeBonus).toBe(4);
    expect(s.combo).toBe(1);
    expect(s.score).toBe(100);
    const fast = applyDelivery(s, 40, 1);
    expect(fast.fast).toBe(true);
    expect(fast.timeBonus).toBe(5);
    expect(s.combo).toBe(2);
    expect(s.score).toBe(300);
    applyDelivery(s, 40, 30);
    expect(s.combo).toBe(1);
  });

  it("penalizes each obstacle only once and never goes below zero", () => {
    const s = createScoreState();
    s.timeLeft = 4;
    expect(applyCrash(s, "snowman", "a")).toBe(2);
    expect(applyCrash(s, "snowman", "a")).toBe(0);
    expect(s.timeLeft).toBe(2);
    applyCrash(s, "fence", "b");
    expect(s.timeLeft).toBe(0);
    expect(s.ended).toBe(true);
  });

  it("ends the round at 0 without negative time", () => {
    const s = createScoreState();
    s.timeLeft = 0.2;
    tickTimer(s, 1, false);
    expect(s.timeLeft).toBe(0);
    expect(s.ended).toBe(true);
    tickTimer(s, 1, false);
    expect(s.timeLeft).toBe(0);
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(-4)).toBe("0:00");
  });
});
