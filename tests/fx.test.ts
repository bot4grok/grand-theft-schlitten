import { describe, expect, it } from "vitest";
import { giftFlight, giftLanded, giftSpin } from "../src/jobs/delivery/arc";
import { burstOffsets, shatterOffsets } from "../src/render/burst";

describe("gift tumbling arc", () => {
  it("peaks in the middle and lands at the door", () => {
    const from = { x: 0, y: 1.8, z: 0 };
    const to = { x: 10, y: 1.4, z: 4 };
    const mid = giftFlight(0.5, from, to);
    const end = giftFlight(1, from, to);
    expect(mid.y).toBeGreaterThan(from.y + 3);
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

  it("snowman shards fly outward and fall", () => {
    const bits = shatterOffsets(6);
    expect(bits).toHaveLength(6);
    const spread = bits.reduce((m, b) => m + Math.hypot(b.vx, b.vz), 0);
    expect(spread).toBeGreaterThan(8);
    expect(bits.every((b) => b.gravity < 0)).toBe(true);
  });
});
