import { describe, expect, it } from "vitest";
import { cabinMetrics } from "../src/town/build-meshes";
import { generateTown } from "../src/town/generate";
import {
  cameraHeadingFromLook,
  clearOfHud,
  edgeFromView,
  edgeMarkerPos,
  HUD_COMPASS,
  HUD_TOP,
  isBehindDeg,
  PILLAR_HEIGHT,
  pillarOpacity,
  screenArrowDeg,
  viewArrowDeg,
} from "../src/render/nav";

function inCompass(x: number, y: number): boolean {
  return x < HUD_COMPASS.x2 && y > HUD_COMPASS.y1 && y < HUD_COMPASS.y2;
}

describe("HUD guidance direction", () => {
  it("points up, right, down, and left relative to camera heading 0", () => {
    expect(screenArrowDeg(0, 0, 10)).toBeCloseTo(0, 5);
    expect(screenArrowDeg(0, 10, 0)).toBeCloseTo(90, 5);
    expect(screenArrowDeg(0, 0, -10)).toBeCloseTo(180, 5);
    expect(screenArrowDeg(0, -10, 0)).toBeCloseTo(-90, 5);
  });

  it("points down when the house is behind the camera, for every cardinal look", () => {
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

  it("uses camera view space so on-screen forward is up, even if the van faces elsewhere", () => {
    expect(viewArrowDeg(0, -10)).toBeCloseTo(0, 5);
    expect(viewArrowDeg(10, 0)).toBeCloseTo(90, 5);
    expect(viewArrowDeg(-10, 0)).toBeCloseTo(-90, 5);
    expect(Math.abs(viewArrowDeg(0, 10))).toBeCloseTo(180, 5);
    const camH = cameraHeadingFromLook(20, 0, 0, 0);
    expect(camH).toBeCloseTo(-Math.PI / 2, 5);
  });

  it("points left when the camera looks east and the house is north", () => {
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
    expect(far.halo).toBeGreaterThan(0.4);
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
    expect(right.x).toBeGreaterThan(0.85);
    expect(right.deg).toBeCloseTo(90, 5);

    const left = edgeMarkerPos(-2, 0, false)!;
    expect(left.x).toBeLessThan(0.2);
    expect(left.deg).toBeCloseTo(-90, 5);
    expect(inCompass(left.x, left.y)).toBe(false);

    const up = edgeMarkerPos(0, 2, false)!;
    expect(up.y).toBeGreaterThan(HUD_TOP);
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
    expect(left.x).toBeLessThan(0.2);
    expect(left.deg).toBeCloseTo(-90, 5);
    expect(inCompass(left.x, left.y)).toBe(false);

    expect(edgeFromView(0.4, 0.2, -8)).toBeNull();

    const back = edgeFromView(0, 4, 10)!;
    expect(back.y).toBeGreaterThan(0.8);
    expect(Math.abs(back.deg)).toBeCloseTo(180, 5);
  });

  it("slides a left-edge pip off the compass card", () => {
    const cleared = clearOfHud(0.06, 0.5);
    expect(inCompass(cleared.x, cleared.y)).toBe(false);
    expect(cleared.y < HUD_COMPASS.y1 || cleared.y > HUD_COMPASS.y2).toBe(true);
  });
});
