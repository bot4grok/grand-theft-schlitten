import { describe, expect, it } from "vitest";
import { giftFlight, giftLanded, giftSpin } from "../src/jobs/delivery/arc";
import { burstOffsets, hatScarfOffsets, shatterOffsets } from "../src/render/burst";

describe("gift tumbling arc", () => {
  it("peaks in the middle and lands at the door", () => {
    const from = { x: 0, y: 1.8, z: 0 };
    const to = { x: 10, y: 1.4, z: 4 };
    const mid = giftFlight(0.5, from, to);
    const end = giftFlight(1, from, to);
    expect(mid.y).toBeGreaterThan(from.y + 2);
    expect(mid.y).toBeLessThan(from.y + 3.2);
    expect(end.x).toBeCloseTo(to.x);
    expect(end.z).toBeCloseTo(to.z);
    expect(giftLanded(0.99)).toBe(false);
    expect(giftLanded(1)).toBe(true);
  });

  it("keeps spinning on all three axes", () => {
    const s = giftSpin(0.5);
    expect(s.x).toBeGreaterThan(1);
    expect(s.y).toBeGreaterThan(s.x);
    expect(s.z).toBeGreaterThan(1);
  });
});

describe("cheap burst layouts", () => {
  it("gift puff rises around the landing point", () => {
    const bits = burstOffsets(8);
    expect(bits).toHaveLength(8);
    expect(bits.every((b) => b.vy > 0)).toBe(true);
  });

  it("snowman shards fly forward and sideways so they clear the van", () => {
    const bits = shatterOffsets(8, 0);
    expect(bits).toHaveLength(8);
    expect(bits.every((b) => b.vz > 0.8)).toBe(true);
    expect(bits.some((b) => b.vx > 0.8)).toBe(true);
    expect(bits.some((b) => b.vx < -0.8)).toBe(true);
    expect(bits.every((b) => b.gravity < 0)).toBe(true);
    expect(bits.every((b) => b.s < 1.15)).toBe(true);
    expect(bits.every((b) => b.s > 0.7)).toBe(true);
  });

  it("includes a hat and scarf that stay smaller than the old orange blobs", () => {
    const bits = hatScarfOffsets(0);
    expect(bits).toHaveLength(2);
    expect(bits.every((b) => b.s < 1.2)).toBe(true);
    expect(bits.every((b) => b.vz > 0.4)).toBe(true);
  });
});
