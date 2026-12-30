import {
  BLOCK_SIZE,
  GRID_SIZE,
  STREET_WIDTH,
  townExtent,
} from "../core/config";
import type { Rng } from "../core/random";
import { createRng } from "../core/random";
import type { Aabb, CollisionWorld, Obstacle } from "./collision";

export type Facing = 0 | 1 | 2 | 3;

export type House = {
  id: number;
  col: number;
  row: number;
  facing: Facing;
  aabb: Aabb;
  door: { x: number; z: number };
  zone: Aabb;
  color: number;
  trim: number;
  roof: number;
  height: number;
  chimney: { x: number; z: number };
};

export type StreetNode = { i: number; j: number; x: number; z: number };

export type Town = {
  seed: number;
  houses: House[];
  walls: Aabb[];
  obstacles: Obstacle[];
  nodes: StreetNode[];
  spawn: { x: number; z: number; heading: number };
  plaza: { x: number; z: number };
};

export const HOUSE_COLORS = [0xb23b3b, 0xc9d4e0, 0xd4c4a8, 0x3f6b4e, 0x6a4c8a] as const;
export const ROOF_COLORS = [0x3b2a2a, 0x5c3a2e, 0x2f3b4c, 0x6b2e2e] as const;
export const TRIM_COLORS = [0xf2efe6, 0xe7d7b5, 0xdfe7ef] as const;

export function blockOrigin(col: number, row: number): { x: number; z: number } {
  const origin = -townExtent() / 2 + STREET_WIDTH;
  return {
    x: origin + col * (BLOCK_SIZE + STREET_WIDTH),
    z: origin + row * (BLOCK_SIZE + STREET_WIDTH),
  };
}

export function intersectionPos(i: number, j: number): { x: number; z: number } {
  const origin = -townExtent() / 2 + STREET_WIDTH / 2;
  const step = BLOCK_SIZE + STREET_WIDTH;
  return { x: origin + i * step, z: origin + j * step };
}

function houseAabb(cx: number, cz: number, facing: Facing, w: number, d: number): Aabb {
  const along = facing === 1 || facing === 3;
  const hw = along ? d / 2 : w / 2;
  const hd = along ? w / 2 : d / 2;
  return { minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd };
}

function doorAndZone(aabb: Aabb, facing: Facing): { door: { x: number; z: number }; zone: Aabb } {
  const mx = (aabb.minX + aabb.maxX) / 2;
  const mz = (aabb.minZ + aabb.maxZ) / 2;
  const zoneW = 6.4;
  const zoneD = 4.2;
  if (facing === 0) {
    return {
      door: { x: mx, z: aabb.minZ },
      zone: { minX: mx - zoneW / 2, maxX: mx + zoneW / 2, minZ: aabb.minZ - zoneD - 0.4, maxZ: aabb.minZ - 0.4 },
    };
  }
  if (facing === 2) {
    return {
      door: { x: mx, z: aabb.maxZ },
      zone: { minX: mx - zoneW / 2, maxX: mx + zoneW / 2, minZ: aabb.maxZ + 0.4, maxZ: aabb.maxZ + zoneD + 0.4 },
    };
  }
  if (facing === 1) {
    return {
      door: { x: aabb.maxX, z: mz },
      zone: { minX: aabb.maxX + 0.4, maxX: aabb.maxX + zoneD + 0.4, minZ: mz - zoneW / 2, maxZ: mz + zoneW / 2 },
    };
  }
  return {
    door: { x: aabb.minX, z: mz },
    zone: { minX: aabb.minX - zoneD - 0.4, maxX: aabb.minX - 0.4, minZ: mz - zoneW / 2, maxZ: mz + zoneW / 2 },
  };
}

function courtyard(col: number, row: number): Aabb {
  const o = blockOrigin(col, row);
  const pad = 1.2;
  return {
    minX: o.x + pad,
    maxX: o.x + BLOCK_SIZE - pad,
    minZ: o.z + pad,
    maxZ: o.z + BLOCK_SIZE - pad,
  };
}

export function generateTown(seed: number): Town {
  const rng = createRng(seed);
  const houses: House[] = [];
  const walls: Aabb[] = [];
  const obstacles: Obstacle[] = [];
  let houseId = 0;

  const facings: Facing[][] = [
    [0, 1],
    [3, 2],
  ];

  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const o = blockOrigin(col, row);
      walls.push(courtyard(col, row));
      const inset = 6.4;
      const spots = [
        { x: o.x + inset, z: o.z + inset, facing: facings[0]![0]! },
        { x: o.x + BLOCK_SIZE - inset, z: o.z + inset, facing: facings[0]![1]! },
        { x: o.x + inset, z: o.z + BLOCK_SIZE - inset, facing: facings[1]![0]! },
        { x: o.x + BLOCK_SIZE - inset, z: o.z + BLOCK_SIZE - inset, facing: facings[1]![1]! },
      ];
      for (const spot of spots) {
        const w = rng.float(9.4, 11.6);
        const d = rng.float(8.2, 10.2);
        const height = rng.float(6.5, 9.2);
        const aabb = houseAabb(spot.x, spot.z, spot.facing, w, d);
        const { door, zone } = doorAndZone(aabb, spot.facing);
        const hx = (aabb.minX + aabb.maxX) / 2;
        const hz = (aabb.minZ + aabb.maxZ) / 2;
        const chimney = {
          x: hx + (door.x - hx) * 0.42 + rng.float(-0.7, 0.7),
          z: hz + (door.z - hz) * 0.42 + rng.float(-0.7, 0.7),
        };
        houses.push({
          id: houseId++,
          col,
          row,
          facing: spot.facing,
          aabb,
          door,
          zone,
          color: rng.pick(HOUSE_COLORS),
          trim: rng.pick(TRIM_COLORS),
          roof: rng.pick(ROOF_COLORS),
          height,
          chimney,
        });
        walls.push(aabb);
      }
      scatterFences(rng, o, obstacles, `${col}:${row}`);
      scatterSnowmen(rng, o, col, row, obstacles);
    }
  }

  addBorder(walls);

  const nodes: StreetNode[] = [];
  for (let j = 0; j <= GRID_SIZE; j++) {
    for (let i = 0; i <= GRID_SIZE; i++) {
      const p = intersectionPos(i, j);
      nodes.push({ i, j, x: p.x, z: p.z });
    }
  }

  const south = intersectionPos(Math.floor(GRID_SIZE / 2), GRID_SIZE);
  const firstBlock = blockOrigin(1, GRID_SIZE - 1);
  return {
    seed,
    houses,
    walls,
    obstacles,
    nodes,
    spawn: { x: south.x, z: south.z + 2, heading: Math.PI },
    plaza: { x: firstBlock.x + BLOCK_SIZE - 2.8, z: firstBlock.z + BLOCK_SIZE / 2 },
  };
}

function addBorder(walls: Aabb[]) {
  const e = townExtent() / 2;
  const t = 2.4;
  walls.push({ minX: -e - t, maxX: e + t, minZ: -e - t, maxZ: -e });
  walls.push({ minX: -e - t, maxX: e + t, minZ: e, maxZ: e + t });
  walls.push({ minX: -e - t, maxX: -e, minZ: -e, maxZ: e });
  walls.push({ minX: e, maxX: e + t, minZ: -e, maxZ: e });
}

function scatterFences(rng: Rng, o: { x: number; z: number }, obstacles: Obstacle[], tag: string) {
  const n = rng.int(2, 4);
  for (let i = 0; i < n; i++) {
    const side = rng.int(0, 3);
    const along = rng.float(4, BLOCK_SIZE - 4);
    let aabb: Aabb;
    if (side === 0) {
      const z = o.z - 0.55;
      aabb = { minX: o.x + along - 2.3, maxX: o.x + along + 2.3, minZ: z - 0.16, maxZ: z + 0.16 };
    } else if (side === 1) {
      const z = o.z + BLOCK_SIZE + 0.55;
      aabb = { minX: o.x + along - 2.3, maxX: o.x + along + 2.3, minZ: z - 0.16, maxZ: z + 0.16 };
    } else if (side === 2) {
      const x = o.x - 0.55;
      aabb = { minX: x - 0.16, maxX: x + 0.16, minZ: o.z + along - 2.3, maxZ: o.z + along + 2.3 };
    } else {
      const x = o.x + BLOCK_SIZE + 0.55;
      aabb = { minX: x - 0.16, maxX: x + 0.16, minZ: o.z + along - 2.3, maxZ: o.z + along + 2.3 };
    }
    obstacles.push({ id: `fence:${tag}:${i}`, kind: "fence", aabb, live: true });
  }
}

function scatterSnowmen(
  rng: Rng,
  o: { x: number; z: number },
  col: number,
  row: number,
  obstacles: Obstacle[],
) {
  const n = rng.int(1, 2);
  for (let i = 0; i < n; i++) {
    const side = rng.int(0, 3);
    let x = o.x + BLOCK_SIZE / 2;
    let z = o.z + BLOCK_SIZE / 2;
    const curb = 0.95;
    if (side === 0) {
      x = o.x - curb;
      z = o.z + rng.float(5, BLOCK_SIZE - 5);
    } else if (side === 1) {
      x = o.x + BLOCK_SIZE + curb;
      z = o.z + rng.float(5, BLOCK_SIZE - 5);
    } else if (side === 2) {
      z = o.z - curb;
      x = o.x + rng.float(5, BLOCK_SIZE - 5);
    } else {
      z = o.z + BLOCK_SIZE + curb;
      x = o.x + rng.float(5, BLOCK_SIZE - 5);
    }
    const r = 0.85;
    obstacles.push({
      id: `snow:${col}:${row}:${i}`,
      kind: "snowman",
      aabb: { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r },
      live: true,
    });
  }
}

export function asWorld(town: Town): CollisionWorld {
  return { walls: town.walls, obstacles: town.obstacles };
}

export { townExtent, BLOCK_SIZE, GRID_SIZE, STREET_WIDTH };
