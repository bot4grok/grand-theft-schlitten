import { describe, expect, it } from "vitest";
import { FIXED_DT, MAX_STEPS, advanceSimulation } from "../src/core/shell";
import { reduce } from "../src/core/fsm";

describe("fixed timestep", () => {
  it("runs two 60 Hz steps for a 30 FPS frame and keeps leftover time", () => {
    const steps: number[] = [];
    const rest = advanceSimulation(1 / 30 + FIXED_DT / 2, (dt) => steps.push(dt));
    expect(steps).toEqual([FIXED_DT, FIXED_DT]);
    expect(rest).toBeCloseTo(FIXED_DT / 2, 8);
  });

  it("caps at four steps and drops leftover to avoid a spiral of death", () => {
    const steps: number[] = [];
    const rest = advanceSimulation(FIXED_DT * 10, () => steps.push(1));
    expect(steps).toHaveLength(MAX_STEPS);
    expect(rest).toBe(0);
  });
});

describe("game fsm", () => {
  it("walks title to play to pause to play to result to title", () => {
    let state = reduce("title", { type: "START" });
    expect(state).toBe("playing");
    state = reduce(state, { type: "PAUSE" });
    expect(state).toBe("paused");
    state = reduce(state, { type: "RESUME" });
    expect(state).toBe("playing");
    state = reduce(state, { type: "END" });
    expect(state).toBe("result");
    state = reduce(state, { type: "RESTART" });
    expect(state).toBe("title");
  });

  it("ignores events that are not allowed in the current state", () => {
    expect(reduce("title", { type: "PAUSE" })).toBe("title");
    expect(reduce("result", { type: "START" })).toBe("result");
  });
});
