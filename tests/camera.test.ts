import { describe, expect, it } from "vitest";
import { desiredChase, pointInAabb, segmentHitsAabb } from "../src/render/chase-camera";
import { cameraHeadingFromLook, screenArrowDeg, viewArrowDeg } from "../src/render/nav";

describe("chase camera occlusion", () => {
  it("sits on the heading line, raised, with no sideways offset", () => {
    const pose = desiredChase({ x: 0, z: 0, heading: 0, speed: 0 }, []);
    expect(pose.x).toBeCloseTo(0, 5);
    expect(pose.z).toBeCloseTo(-19.6, 5);
    expect(pose.height).toBeCloseTo(6.55, 5);
    expect(pose.y).toBeGreaterThan(6);
  });

  it("uses a real segment test, not the AABB of the whole camera-to-car box", () => {
    const house = { minX: 4, maxX: 10, minZ: -2, maxZ: 2 };
    expect(segmentHitsAabb(0, 0, 0, 12, house)).toBe(false);
    expect(segmentHitsAabb(0, 0, 12, 0, house)).toBe(true);
  });

  it("orbits beside a lot that contains the default chase seat", () => {
    const car = { x: 0, z: 0, heading: 0, speed: 10 };
    const lot = { minX: -8, maxX: 8, minZ: -24, maxZ: -12 };
    const open = desiredChase(car, []);
    const blocked = desiredChase(car, [lot]);
    expect(Math.abs(blocked.x)).toBeGreaterThan(2);
    expect(blocked.height).toBeCloseTo(open.height, 5);
    expect(pointInAabb(blocked.x, blocked.z, lot, 0.12)).toBe(false);
  });

  it("does not treat a courtyard beside the street as a hit", () => {
    const car = { x: 0, z: 0, heading: 0, speed: 8 };
    const courtyard = { minX: 8, maxX: 36, minZ: -14, maxZ: 16 };
    const open = desiredChase(car, []);
    const beside = desiredChase(car, [courtyard]);
    expect(beside.dist).toBeCloseTo(open.dist, 5);
    expect(pointInAabb(beside.x, beside.z, courtyard)).toBe(false);
  });

  it("ejects when the default chase seat sits inside a lot", () => {
    const car = { x: 0, z: 0, heading: 0, speed: 6 };
    const lot = { minX: -6, maxX: 0.5, minZ: -16, maxZ: -7 };
    const pose = desiredChase(car, [lot]);
    expect(pointInAabb(pose.x, pose.z, lot, 0.15)).toBe(false);
  });
});

describe("HUD arrow", () => {
  it("points up when the waypoint is camera-forward", () => {
    expect(screenArrowDeg(0, 0, 10)).toBeCloseTo(0, 5);
    expect(screenArrowDeg(0, 10, 0)).toBeCloseTo(90, 5);
    expect(screenArrowDeg(Math.PI / 2, 10, 0)).toBeCloseTo(0, 5);
  });

  it("points down when the target is behind the camera look", () => {
    expect(Math.abs(screenArrowDeg(0, 0, -10))).toBeCloseTo(180, 5);
    const flipped = ((screenArrowDeg(Math.PI, 0, 10) % 360) + 360) % 360;
    expect(flipped).toBeGreaterThan(170);
    expect(flipped).toBeLessThan(190);
    const camH = cameraHeadingFromLook(0, 8, 0, 0);
    expect(Math.abs(screenArrowDeg(camH, 0, 10))).toBeCloseTo(180, 5);
    expect(Math.abs(viewArrowDeg(0, 12))).toBeCloseTo(180, 5);
    expect(viewArrowDeg(0, -12)).toBeCloseTo(0, 5);
  });

  it("derives camera heading from look-at", () => {
    expect(cameraHeadingFromLook(0, 0, 0, 8)).toBeCloseTo(0, 5);
    expect(cameraHeadingFromLook(0, 0, 8, 0)).toBeCloseTo(Math.PI / 2, 5);
  });
});
