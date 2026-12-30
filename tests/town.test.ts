import { describe, expect, it } from "vitest";
import { BLOCK_SIZE, CAR_RADIUS, GRID_SIZE, STREET_WIDTH } from "../src/core/config";
import { circleHitsAabb } from "../src/town/collision";
import { cabinMetrics, lampPositions, roofSlopeSamples } from "../src/town/build-meshes";
import { blockOrigin, generateTown } from "../src/town/generate";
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

  it("keeps fences on the curb, not in the driving lane or intersections", () => {
    const town = generateTown(42);
    const fences = town.obstacles.filter((o) => o.kind === "fence");
    expect(fences.length).toBeGreaterThan(8);
    for (const o of fences) {
      const x = (o.aabb.minX + o.aabb.maxX) / 2;
      const z = (o.aabb.minZ + o.aabb.maxZ) / 2;
      let curb = Infinity;
      for (let row = 0; row < GRID_SIZE; row++) {
        for (let col = 0; col < GRID_SIZE; col++) {
          const b = blockOrigin(col, row);
          const dx = x < b.x ? b.x - x : x > b.x + BLOCK_SIZE ? x - (b.x + BLOCK_SIZE) : 0;
          const dz = z < b.z ? b.z - z : z > b.z + BLOCK_SIZE ? z - (b.z + BLOCK_SIZE) : 0;
          if (dx === 0 && z >= b.z && z <= b.z + BLOCK_SIZE) curb = Math.min(curb, 0);
          else if (dz === 0 && x >= b.x && x <= b.x + BLOCK_SIZE) curb = Math.min(curb, 0);
          else if (dx > 0 && dz === 0) curb = Math.min(curb, dx);
          else if (dz > 0 && dx === 0) curb = Math.min(curb, dz);
        }
      }
      expect(curb).toBeGreaterThan(0.15);
      expect(curb).toBeLessThan(0.7);
      expect(curb).toBeLessThan(STREET_WIDTH * 0.12);
    }
  });

  it("puts street lamps on the sidewalk inside each block corner", () => {
    for (const lamp of lampPositions()) {
      let onWalk = false;
      for (let row = 0; row < GRID_SIZE; row++) {
        for (let col = 0; col < GRID_SIZE; col++) {
          const b = blockOrigin(col, row);
          const inset = lamp.x > b.x + 0.8 && lamp.x < b.x + BLOCK_SIZE - 0.8
            && lamp.z > b.z + 0.8 && lamp.z < b.z + BLOCK_SIZE - 0.8
            && (lamp.x < b.x + 2.3 || lamp.x > b.x + BLOCK_SIZE - 2.3)
            && (lamp.z < b.z + 2.3 || lamp.z > b.z + BLOCK_SIZE - 2.3);
          if (inset) onWalk = true;
        }
      }
      expect(onWalk).toBe(true);
    }
  });

  it("gives cabins a pitched roof that fits inside the lot instead of a giant slab", () => {
    const town = generateTown(42);
    for (const house of town.houses) {
      const m = cabinMetrics(house);
      expect(m.peak).toBeGreaterThan(1.8);
      expect(m.peak).toBeLessThan(m.span * 0.5);
    }
    const colors = new Set(town.houses.map((h) => h.color));
    expect(colors.size).toBeGreaterThan(3);
  });

  it("keeps the ridge as the highest point on every facing", () => {
    const town = generateTown(42);
    const seen = new Set<number>();
    for (const house of town.houses) {
      seen.add(house.facing);
      for (const slope of roofSlopeSamples(house)) {
        expect(slope.innerY, `facing ${house.facing} house ${house.id}`).toBeGreaterThan(slope.outerY + 0.8);
      }
    }
    expect(seen).toEqual(new Set([0, 1, 2, 3]));
  });

  it("puts snowmen on the curb, not in the driving lane", () => {
    const town = generateTown(42);
    const snowmen = town.obstacles.filter((o) => o.kind === "snowman");
    expect(snowmen.length).toBeGreaterThan(8);
    for (const o of snowmen) {
      const x = (o.aabb.minX + o.aabb.maxX) / 2;
      const z = (o.aabb.minZ + o.aabb.maxZ) / 2;
      let curb = Infinity;
      for (let row = 0; row < GRID_SIZE; row++) {
        for (let col = 0; col < GRID_SIZE; col++) {
          const b = blockOrigin(col, row);
          const dx = x < b.x ? b.x - x : x > b.x + BLOCK_SIZE ? x - (b.x + BLOCK_SIZE) : 0;
          const dz = z < b.z ? b.z - z : z > b.z + BLOCK_SIZE ? z - (b.z + BLOCK_SIZE) : 0;
          if (dx === 0 && z >= b.z && z <= b.z + BLOCK_SIZE) curb = Math.min(curb, 0);
          else if (dz === 0 && x >= b.x && x <= b.x + BLOCK_SIZE) curb = Math.min(curb, 0);
          else if (dx > 0 && dz === 0) curb = Math.min(curb, dx);
          else if (dz > 0 && dx === 0) curb = Math.min(curb, dz);
        }
      }
      expect(curb).toBeGreaterThan(0.4);
      expect(curb).toBeLessThan(1.5);
      expect(curb).toBeLessThan(STREET_WIDTH * 0.2);
    }
  });

  it("puts the decorated-tree plaza on the first street the player drives", () => {
    const town = generateTown(42);
    expect(Math.abs(town.plaza.x - town.spawn.x)).toBeLessThan(STREET_WIDTH + 6);
    expect(Math.abs(town.plaza.z - town.spawn.z)).toBeLessThan(BLOCK_SIZE + STREET_WIDTH);
    for (const house of town.houses) {
      const pad = 3.2;
      const hit =
        town.plaza.x > house.aabb.minX - pad &&
        town.plaza.x < house.aabb.maxX + pad &&
        town.plaza.z > house.aabb.minZ - pad &&
        town.plaza.z < house.aabb.maxZ + pad;
      expect(hit, `plaza inside house ${house.id}`).toBe(false);
    }
  });

  it("keeps roadside fences and snowmen out of delivery parking zones", () => {
    for (const seed of [1, 7, 42, 99, 20261229]) {
      const town = generateTown(seed);
      for (const ob of town.obstacles) {
        for (const house of town.houses) {
          const hit =
            ob.aabb.minX < house.zone.maxX + 0.4 &&
            ob.aabb.maxX > house.zone.minX - 0.4 &&
            ob.aabb.minZ < house.zone.maxZ + 0.4 &&
            ob.aabb.maxZ > house.zone.minZ - 0.4;
          expect(hit, `${ob.id} in zone of house ${house.id} seed ${seed}`).toBe(false);
        }
      }
    }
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
