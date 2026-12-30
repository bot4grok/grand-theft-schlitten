import { describe, expect, it } from "vitest";
import {
  CAR_SLIP,
  CAR_STEER,
  CAR_STEER_SMOOTH,
  IMPULSE_DEG,
  IMPULSE_TIME,
} from "../src/core/config";
import { emptyInput, type DriveInput } from "../src/input/input";
import { createCar, updateCar } from "../src/vehicle/car";
import type { CollisionWorld } from "../src/town/collision";

const open: CollisionWorld = { walls: [], obstacles: [] };
const DT = 1 / 60;

function drive(partial: Partial<DriveInput>): DriveInput {
  return { ...emptyInput(), ...partial };
}

function movingCar() {
  const car = createCar(0, 0, 0);
  car.speed = 12;
  car.vz = 12;
  return car;
}

function deg(rad: number) {
  return (Math.abs(rad) * 180) / Math.PI;
}

function holdSteer(seconds: number) {
  const car = movingCar();
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) {
    updateCar(car, DT, drive({ throttle: 1, steer: 1 }), open);
  }
  return deg(car.heading);
}

describe("steering feel", () => {
  it("keeps tunables in config that add up cleanly to 90°", () => {
    expect(IMPULSE_DEG).toBe(30);
    expect(90 % IMPULSE_DEG).toBe(0);
    expect(IMPULSE_TIME).toBeCloseTo(0.35, 5);
    expect(CAR_STEER).toBeCloseTo(1.58, 5);
    expect(CAR_STEER_SMOOTH).toBe(11);
    expect(CAR_SLIP).toBe(18);
  });

  it("turns only a little on a short key tap (0.15 s)", () => {
    const turned = holdSteer(0.15);
    expect(turned).toBeGreaterThan(5);
    expect(turned).toBeLessThan(16);
  });

  it("turns a modest amount on a 0.5 s hold", () => {
    const turned = holdSteer(0.5);
    expect(turned).toBeGreaterThan(22);
    expect(turned).toBeLessThan(48);
  });

  it("reaches 90° in about a second of hold, not a sluggish 1.4 s", () => {
    const car = movingCar();
    let frames = 0;
    while (deg(car.heading) < 90 && frames < 300) {
      updateCar(car, DT, drive({ throttle: 1, steer: 1 }), open);
      frames += 1;
    }
    const seconds = frames * DT;
    expect(seconds).toBeGreaterThan(0.85);
    expect(seconds).toBeLessThan(1.28);
  });

  it("eases steer in and out instead of snapping", () => {
    const car = movingCar();
    updateCar(car, DT, drive({ throttle: 1, steer: 1 }), open);
    expect(car.steer).toBeGreaterThan(0.05);
    expect(car.steer).toBeLessThan(0.35);
    for (let i = 0; i < 45; i++) updateCar(car, DT, drive({ throttle: 1, steer: 1 }), open);
    expect(car.steer).toBeGreaterThan(0.9);
    updateCar(car, DT, drive({ throttle: 1, steer: 0 }), open);
    expect(car.steer).toBeLessThan(0.9);
    expect(car.steer).toBeGreaterThan(0.7);
  });

  it("applies a touch impulse over IMPULSE_TIME, not all at once", () => {
    const car = movingCar();
    updateCar(car, DT, drive({ throttle: 1, turnImpulse: IMPULSE_DEG }), open);
    expect(deg(car.heading)).toBeLessThan(3);
    const frames = Math.round(IMPULSE_TIME * 60);
    for (let i = 0; i < frames; i++) updateCar(car, DT, drive({ throttle: 1 }), open);
    expect(deg(car.heading)).toBeGreaterThan(12);
    expect(deg(car.heading)).toBeLessThan(IMPULSE_DEG - 2);
    for (let i = 0; i < 24; i++) updateCar(car, DT, drive({ throttle: 1 }), open);
    expect(deg(car.heading)).toBeGreaterThan(IMPULSE_DEG - 2);
    expect(deg(car.heading)).toBeLessThan(IMPULSE_DEG + 2);
  });

  it("lands on 90° after three 30° taps", () => {
    const car = movingCar();
    for (let tap = 0; tap < 3; tap++) {
      updateCar(car, DT, drive({ throttle: 1, turnImpulse: IMPULSE_DEG }), open);
      for (let i = 0; i < 6; i++) updateCar(car, DT, drive({ throttle: 1 }), open);
    }
    for (let i = 0; i < 50; i++) updateCar(car, DT, drive({ throttle: 1 }), open);
    expect(deg(car.heading)).toBeGreaterThan(87);
    expect(deg(car.heading)).toBeLessThan(93);
  });

  it("keeps grip so velocity follows heading instead of drifting", () => {
    const car = movingCar();
    for (let i = 0; i < 40; i++) updateCar(car, DT, drive({ throttle: 1, steer: 1 }), open);
    const hx = Math.sin(car.heading);
    const hz = Math.cos(car.heading);
    const along = car.vx * hx + car.vz * hz;
    const lateral = Math.abs(-car.vx * hz + car.vz * hx);
    expect(Math.abs(along)).toBeGreaterThan(8);
    expect(lateral).toBeLessThan(Math.abs(along) * 0.22);
  });
});
