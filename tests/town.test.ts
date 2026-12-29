import { describe, expect, it } from "vitest";
import { CAR_RADIUS, GRID_SIZE } from "../src/core/config";
import { circleHitsAabb } from "../src/town/collision";
import { generateTown } from "../src/town/generate";
import { hopCount, houseNode, pickHouse, shortestPath } from "../src/town/route";

function zoneStreetSample(house: { aabb: { minX: number; maxX: number; minZ: number; maxZ: number }; zone: { minX: number; maxX: number; minZ: number; maxZ: number } }) {
  const z = house.zone;
  const mx = (z.minX + z.maxX) / 2;
  const mz = (z.minZ + z.maxZ) / 2;
  const cx = (house.aabb.minX + house.aabb.maxX) / 2;
  const cz = (house.aabb.minZ + house.aabb.maxZ) / 2;
  const dx = mx - cx;
  const dz = mz - cz;
  const len = Math.hypot(dx, dz) || 1;
  const x = Math.min(z.maxX, Math.max(z.minX, mx + (dx / len) * 1.4));
  const zz = Math.min(z.maxZ, Math.max(z.minZ, mz + (dz / len) * 1.4));
  return { x, z: zz };
}

describe("town generator", () => {
  it("builds a 4×4 town whose houses are reachable by street", () => {
    const town = generateTown(42);
    expect(town.houses).toHaveLength(GRID_SIZE * GRID_SIZE * 4);
    const start = town.nodes[0]!;
    for (const house of town.houses) {
      const path = shortestPath(town, start, houseNode(town, house));
      expect(path.length).toBeGreaterThan(0);
    }
  });

  it("picks delivery targets 1–3 blocks away and never the previous house", () => {
    const town = generateTown(7);
    const first = pickHouse(town, null, () => 0.2);
    expect(hopCount(first.path)).toBeGreaterThanOrEqual(1);
    expect(hopCount(first.path)).toBeLessThanOrEqual(3);
    for (let i = 0; i < 12; i++) {
      const next = pickHouse(town, first.house, () => (i + 1) / 13);
      expect(next.house.id).not.toBe(first.house.id);
      expect(hopCount(next.path)).toBeGreaterThanOrEqual(1);
      expect(hopCount(next.path)).toBeLessThanOrEqual(3);
    }
  });

  it("makes two seeds produce different towns", () => {
    const a = generateTown(1);
    const b = generateTown(99);
    expect(a.houses[0]?.color).not.toBe(b.houses[0]?.color);
    expect(a.obstacles.map((o) => o.id).join()).not.toBe(b.obstacles.map((o) => o.id).join());
  });

  it("keeps a driveable sample of every delivery zone off the solid walls", () => {
    for (const seed of [1, 7, 42, 99, 20261229]) {
      const town = generateTown(seed);
      for (const house of town.houses) {
        const p = zoneStreetSample(house);
        const blocked = town.walls.some((w) => circleHitsAabb(p.x, p.z, CAR_RADIUS, w));
        expect(blocked, `seed ${seed} house ${house.id}`).toBe(false);
      }
    }
  });
});
