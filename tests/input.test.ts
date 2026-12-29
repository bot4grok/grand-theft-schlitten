import { describe, expect, it } from "vitest";
import { IMPULSE_DEG, TAP_DELAY } from "../src/core/config";
import { createInput } from "../src/input/input";

function tap(input: ReturnType<typeof createInput>, id: number, x: number, t: number) {
  input.pointerDown(id, x, t);
  input.pointerUp(id, t + 0.01);
}

describe("touch steering", () => {
  it("fires one 45° impulse per tap and does not repeat while held", () => {
    const input = createInput();
    input.setWidth(200);
    input.pointerDown(1, 20, 0);
    input.tick(TAP_DELAY);
    const first = input.sample(true);
    expect(first.turnImpulse).toBe(IMPULSE_DEG);
    input.tick(TAP_DELAY + 0.5);
    const held = input.sample(true);
    expect(held.turnImpulse).toBe(0);
    input.pointerUp(1, 1);
  });

  it("stacks taps in the same direction", () => {
    const input = createInput();
    input.setWidth(200);
    tap(input, 1, 20, 0);
    tap(input, 2, 20, 0.05);
    tap(input, 3, 20, 0.1);
    expect(input.sample(true).turnImpulse).toBe(IMPULSE_DEG * 3);
  });

  it("subtracts a counter-tap from the outstanding turn in the car via opposite impulse", () => {
    const input = createInput();
    input.setWidth(200);
    tap(input, 1, 20, 0);
    tap(input, 2, 180, 0.02);
    expect(input.sample(true).turnImpulse).toBe(0);
  });

  it("brakes with two halves and does not add a steer impulse", () => {
    const input = createInput();
    input.setWidth(200);
    input.pointerDown(1, 20, 0);
    input.pointerDown(2, 180, 0.02);
    const sampled = input.sample(true);
    expect(sampled.brake).toBe(true);
    expect(sampled.turnImpulse).toBe(0);
    expect(sampled.cancelTurns).toBe(true);
    expect(sampled.throttle).toBe(0);
  });

  it("needs both halves released after a brake before a new tap can steer", () => {
    const input = createInput();
    input.setWidth(200);
    input.pointerDown(1, 20, 0);
    input.pointerDown(2, 180, 0.01);
    input.sample(true);
    input.pointerUp(2, 0.04);
    tap(input, 3, 20, 0.05);
    expect(input.sample(true).turnImpulse).toBe(0);
    input.pointerUp(1, 0.06);
    tap(input, 4, 20, 0.08);
    expect(input.sample(true).turnImpulse).toBe(IMPULSE_DEG);
  });
});

describe("keyboard", () => {
  it("maps WASD to throttle and steer", () => {
    const input = createInput();
    input.keyDown("KeyW");
    input.keyDown("KeyA");
    const d = input.sample(false);
    expect(d.throttle).toBe(1);
    expect(d.steer).toBe(-1);
  });
});
