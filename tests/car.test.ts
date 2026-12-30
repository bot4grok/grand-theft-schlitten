import { describe, expect, it } from "vitest";
import { emptyInput, type DriveInput } from "../src/input/input";
import { createCar, updateCar } from "../src/vehicle/car";
import type { CollisionWorld } from "../src/town/collision";

function drive(partial: Partial<DriveInput>): DriveInput {
  return { ...emptyInput(), ...partial };
}

const open: CollisionWorld = { walls: [], obstacles: [] };

describe("kinematic van", () => {
  it("accelerates forward and coasts", () => {
    const car = createCar(0, 0, 0);
    updateCar(car, 1 / 60, drive({ throttle: 1 }), open);
    expect(car.speed).toBeGreaterThan(0);
    const speed = car.speed;
    updateCar(car, 1 / 60, drive({}), open);
    expect(car.speed).toBeLessThan(speed);
  });

  it("does not yaw from steer or impulses while stopped", () => {
    const car = createCar(0, 0, 0);
    updateCar(car, 0.2, drive({ steer: 1, turnImpulse: 45 }), open);
    expect(car.heading).toBeCloseTo(0);
    expect(car.queuedDeg).toBe(45);
  });

  it("applies queued turn while moving and caps outstanding rotation at 180°", () => {
    const car = createCar(0, 0, 0);
    updateCar(car, 0.2, drive({ throttle: 1, turnImpulse: 45 }), open);
    updateCar(car, 0.2, drive({ throttle: 1, turnImpulse: 45 }), open);
    updateCar(car, 0.2, drive({ throttle: 1, turnImpulse: 45 }), open);
    updateCar(car, 0.2, drive({ throttle: 1, turnImpulse: 45 }), open);
    updateCar(car, 0.2, drive({ throttle: 1, turnImpulse: 45 }), open);
    expect(Math.abs(car.queuedDeg)).toBeLessThanOrEqual(180);
  });

  it("slides along a house wall, loses speed, and starts a crash wobble", () => {
    const car = createCar(0, 0, 0);
    for (let i = 0; i < 40; i++) updateCar(car, 1 / 60, drive({ throttle: 1 }), open);
    const speed = car.speed;
    const world: CollisionWorld = {
      walls: [{ minX: -4, maxX: 4, minZ: 4, maxZ: 12 }],
      obstacles: [],
    };
    car.z = 3.2;
    car.heading = 0;
    updateCar(car, 1 / 60, drive({ throttle: 1 }), world);
    expect(car.speed).toBeLessThan(speed);
    expect(car.shake).toBeGreaterThan(0.1);
    const shake = car.shake;
    updateCar(car, 0.2, drive({}), open);
    expect(car.shake).toBeLessThan(shake);
    expect(car.shake).toBeGreaterThan(0);
  });

  it("cancels outstanding turns when the brake says so", () => {
    const car = createCar(0, 0, 0);
    car.queuedDeg = 90;
    updateCar(car, 1 / 60, drive({ cancelTurns: true, brake: true }), open);
    expect(car.queuedDeg).toBe(0);
  });
});
