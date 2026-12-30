import { describe, expect, it } from "vitest";
import { cabinMetrics } from "../src/town/build-meshes";
import { generateTown } from "../src/town/generate";
import {
  chevronPlacements,
  edgeFromView,
  edgeMarkerPos,
  isBehindDeg,
  PILLAR_HEIGHT,
  pillarOpacity,
  screenArrowDeg,
} from "../src/render/nav";

describe("HUD guidance direction", () => {
  it("points up, right, down, and left relative to van heading 0", () => {
    expect(screenArrowDeg(0, 0, 10)).toBeCloseTo(0, 5);
    expect(screenArrowDeg(0, 10, 0)).toBeCloseTo(90, 5);
    expect(screenArrowDeg(0, 0, -10)).toBeCloseTo(180, 5);
    expect(screenArrowDeg(0, -10, 0)).toBeCloseTo(-90, 5);
  });

  it("points down when the house is behind, for every cardinal heading", () => {
    const behind = (heading: number, dx: number, dz: number) => {
      const deg = ((screenArrowDeg(heading, dx, dz) % 360) + 360) % 360;
      expect(deg).toBeGreaterThan(170);
      expect(deg).toBeLessThan(190);
    };
    behind(0, 0, -8);
    behind(Math.PI / 2, -8, 0);
    behind(Math.PI, 0, 8);
    behind(-Math.PI / 2, 8, 0);
    expect(isBehindDeg(180)).toBe(true);
    expect(isBehindDeg(-175)).toBe(true);
    expect(isBehindDeg(0)).toBe(false);
    expect(isBehindDeg(90)).toBe(false);
  });

  it("stays van-relative when heading is east and the house is north", () => {
    expect(screenArrowDeg(Math.PI / 2, 0, 12)).toBeCloseTo(-90, 5);
  });
});

describe("light pillar", () => {
  it("is taller than every cabin roof in a generated town", () => {
    const town = generateTown(42);
    let maxRoof = 0;
    for (const house of town.houses) {
      const { peak } = cabinMetrics(house);
      maxRoof = Math.max(maxRoof, house.height + peak);
    }
    expect(maxRoof).toBeLessThan(12);
    expect(PILLAR_HEIGHT).toBeGreaterThan(maxRoof + 8);
  });

  it("is bright far away and fades next to the van", () => {
    const far = pillarOpacity(80);
    const near = pillarOpacity(6);
    expect(far.core).toBeGreaterThan(0.85);
    expect(far.halo).toBeGreaterThan(0.35);
    expect(near.core).toBeLessThan(0.15);
    expect(near.halo).toBeLessThan(0.08);
    expect(far.core).toBeGreaterThan(near.core);
  });
});

describe("screen-edge marker", () => {
  it("hides when the pillar is on screen", () => {
    expect(edgeMarkerPos(0.2, 0.4, false)).toBeNull();
  });

  it("clamps to the right, left, top, and bottom edges", () => {
    const right = edgeMarkerPos(2, 0, false)!;
    expect(right.x).toBeCloseTo(0.95, 2);
    expect(right.y).toBeCloseTo(0.5, 2);
    expect(right.deg).toBeCloseTo(90, 5);

    const left = edgeMarkerPos(-2, 0, false)!;
    expect(left.x).toBeCloseTo(0.05, 2);
    expect(left.deg).toBeCloseTo(-90, 5);

    const up = edgeMarkerPos(0, 2, false)!;
    expect(up.y).toBeLessThan(0.2);
    expect(up.deg).toBeCloseTo(0, 5);

    const down = edgeMarkerPos(0, -2, false)!;
    expect(down.y).toBeGreaterThan(0.8);
    expect(Math.abs(down.deg)).toBeCloseTo(180, 5);
  });

  it("places a marker at the bottom when the target is behind the camera", () => {
    const pip = edgeMarkerPos(0, 0, true)!;
    expect(pip.y).toBeGreaterThan(0.8);
    expect(Math.abs(pip.deg)).toBeCloseTo(180, 5);
  });

  it("uses view space so a house to the right stays on the right edge", () => {
    const right = edgeFromView(12, 0, -6)!;
    expect(right.x).toBeGreaterThan(0.85);
    expect(right.deg).toBeCloseTo(90, 5);

    const left = edgeFromView(-12, 0, -6)!;
    expect(left.x).toBeLessThan(0.15);
    expect(left.deg).toBeCloseTo(-90, 5);

    expect(edgeFromView(0.4, 0.2, -8)).toBeNull();

    const back = edgeFromView(0, 4, 10)!;
    expect(back.y).toBeGreaterThan(0.8);
    expect(Math.abs(back.deg)).toBeCloseTo(180, 5);
  });
});

describe("road chevrons", () => {
  it("sit in front of the van and yaw toward the next waypoint", () => {
    const ahead = chevronPlacements(0, 0, 0, 0, 20);
    expect(ahead).toHaveLength(3);
    expect(ahead[0]!.z).toBeGreaterThan(5);
    expect(ahead[2]!.z).toBeGreaterThan(ahead[0]!.z);
    expect(ahead[0]!.x).toBeGreaterThan(2);
    expect(ahead[0]!.yaw).toBeCloseTo(0, 5);

    const right = chevronPlacements(0, 0, 0, 12, 0);
    expect(right[0]!.z).toBeGreaterThan(5);
    expect(right[0]!.x).toBeGreaterThan(2);
    expect(right[0]!.yaw).toBeCloseTo(Math.PI / 2, 5);
  });
});
