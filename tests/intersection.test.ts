import { describe, expect, it } from "vitest";
import { IMPULSE_DEG } from "../src/core/config";
import { emptyInput, type DriveInput } from "../src/input/input";
import { asWorld, generateTown, intersectionPos } from "../src/town/generate";
import { createCar, updateCar } from "../src/vehicle/car";

const DT = 1 / 60;
const SPEED = 12;

function drive(partial: Partial<DriveInput>): DriveInput {
  return { ...emptyInput(), ...partial };
}

function headingDeg(rad: number) {
  return (Math.abs(rad) * 180) / Math.PI;
}

function approachIntersection(seed: number) {
  const town = generateTown(seed);
  const dest = intersectionPos(2, 3);
  const car = createCar(dest.x, dest.z - 8, 0);
  car.speed = SPEED;
  car.vz = SPEED;
  return { town, dest, car, world: { walls: town.walls, obstacles: [] as typeof town.obstacles } };
}

describe("90° turn at a real intersection", () => {
  it("keyboard hold completes ~90° on the street without hitting a curb", () => {
    const { car, dest, world } = approachIntersection(42);
    let hitWall = false;
    let frames = 0;
    while (headingDeg(car.heading) < 90 && frames < 180) {
      const hit = updateCar(car, DT, drive({ throttle: 1, steer: 1 }), world);
      if (hit.hitWall) hitWall = true;
      frames += 1;
    }
    expect(headingDeg(car.heading)).toBeGreaterThan(88);
    expect(headingDeg(car.heading)).toBeLessThan(94);
    expect(hitWall).toBe(false);
    expect(frames * DT).toBeLessThan(1.28);
    expect(Math.abs(car.z - dest.z)).toBeLessThan(6);
    expect(Math.abs(car.x - dest.x)).toBeGreaterThan(2);
  });

  it("three 30° touch taps complete ~90° on the street without hitting a curb", () => {
    const { car, dest, world } = approachIntersection(42);
    let hitWall = false;
    let frames = 0;
    let taps = 0;
    let nextTap = 0;
    while (headingDeg(car.heading) < 90 && frames < 180) {
      let impulse = 0;
      if (taps < 3 && frames >= nextTap) {
        impulse = IMPULSE_DEG;
        taps += 1;
        nextTap = frames + 7;
      }
      const hit = updateCar(car, DT, drive({ throttle: 1, turnImpulse: impulse }), world);
      if (hit.hitWall) hitWall = true;
      frames += 1;
    }
    expect(taps).toBe(3);
    expect(headingDeg(car.heading)).toBeGreaterThan(87);
    expect(headingDeg(car.heading)).toBeLessThan(93);
    expect(hitWall).toBe(false);
    expect(Math.abs(car.z - dest.z)).toBeLessThan(6);
    expect(Math.abs(car.x - dest.x)).toBeGreaterThan(2);
  });

  it("uses the live town walls, not an empty world", () => {
    const town = generateTown(42);
    expect(asWorld(town).walls.length).toBeGreaterThan(16);
  });
});
