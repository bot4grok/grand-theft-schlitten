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

export const HOUSE_COLORS = [
  0xc94a4a,
  0xd5e0ea,
  0xe2d2b4,
  0x5d8f6c,
  0x7e62a0,
  0xe08948,
  0x5c82b8,
  0xa06a48,
] as const;
export const ROOF_COLORS = [0x5a3e3e, 0x6e4a38, 0x4a5868, 0x7a3e3e] as const;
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
        const w = rng.float(9.0, 11.2);
        const d = rng.float(7.6, 9.4);
        const height = rng.float(4.55, 5.85);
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
      const zones = houses.filter((h) => h.col === col && h.row === row).map((h) => h.zone);
      scatterFences(rng, o, obstacles, `${col}:${row}`, zones);
      scatterSnowmen(rng, o, col, row, obstacles, zones);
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
    plaza: { x: firstBlock.x + BLOCK_SIZE + 1.35, z: firstBlock.z + BLOCK_SIZE / 2 },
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

function aabbOverlap(a: Aabb, b: Aabb, pad = 0): boolean {
  return a.minX < b.maxX + pad && a.maxX > b.minX - pad && a.minZ < b.maxZ + pad && a.maxZ > b.minZ - pad;
}

function scatterFences(
  rng: Rng,
  o: { x: number; z: number },
  obstacles: Obstacle[],
  tag: string,
  zones: Aabb[],
) {
  const n = rng.int(2, 4);
  const curb = 0.28;
  const half = 1.15;
  let placed = 0;
  for (let attempt = 0; attempt < 18 && placed < n; attempt++) {
    const side = rng.int(0, 3);
    const along = rng.float(8, BLOCK_SIZE - 8);
    let aabb: Aabb;
    if (side === 0) {
      const z = o.z - curb;
      aabb = { minX: o.x + along - half, maxX: o.x + along + half, minZ: z - 0.14, maxZ: z + 0.14 };
    } else if (side === 1) {
      const z = o.z + BLOCK_SIZE + curb;
      aabb = { minX: o.x + along - half, maxX: o.x + along + half, minZ: z - 0.14, maxZ: z + 0.14 };
    } else if (side === 2) {
      const x = o.x - curb;
      aabb = { minX: x - 0.14, maxX: x + 0.14, minZ: o.z + along - half, maxZ: o.z + along + half };
    } else {
      const x = o.x + BLOCK_SIZE + curb;
      aabb = { minX: x - 0.14, maxX: x + 0.14, minZ: o.z + along - half, maxZ: o.z + along + half };
    }
    if (zones.some((z) => aabbOverlap(aabb, z, 1.4))) continue;
    obstacles.push({ id: `fence:${tag}:${placed}`, kind: "fence", aabb, live: true });
    placed += 1;
  }
}

function scatterSnowmen(
  rng: Rng,
  o: { x: number; z: number },
  col: number,
  row: number,
  obstacles: Obstacle[],
  zones: Aabb[],
) {
  const n = rng.int(1, 2);
  let placed = 0;
  for (let attempt = 0; attempt < 12 && placed < n; attempt++) {
    const side = rng.int(0, 3);
    let x = o.x + BLOCK_SIZE / 2;
    let z = o.z + BLOCK_SIZE / 2;
    const curb = 0.52;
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
    const aabb: Aabb = { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r };
    if (zones.some((zone) => aabbOverlap(aabb, zone, 1.2))) continue;
    obstacles.push({
      id: `snow:${col}:${row}:${placed}`,
      kind: "snowman",
      aabb,
      live: true,
    });
    placed += 1;
  }
}

export function asWorld(town: Town): CollisionWorld {
  return { walls: town.walls, obstacles: town.obstacles };
}

export { townExtent, BLOCK_SIZE, GRID_SIZE, STREET_WIDTH };
