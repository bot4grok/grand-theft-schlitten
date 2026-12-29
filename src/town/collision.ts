import type { CarState } from "../vehicle/car";

export type Aabb = { minX: number; maxX: number; minZ: number; maxZ: number };

export type Obstacle = {
  id: string;
  kind: "snowman" | "fence";
  aabb: Aabb;
  live: boolean;
};

export type CollisionWorld = {
  walls: Aabb[];
  obstacles: Obstacle[];
};

export type CollisionHit = {
  hitWall: boolean;
  obstacles: Obstacle[];
};

export function overlaps(a: Aabb, b: Aabb): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ;
}

export function circleHitsAabb(x: number, z: number, r: number, box: Aabb): { dx: number; dz: number } | null {
  const cx = Math.min(box.maxX, Math.max(box.minX, x));
  const cz = Math.min(box.maxZ, Math.max(box.minZ, z));
  let dx = x - cx;
  let dz = z - cz;
  const inside = x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
  if (inside) {
    const left = x - box.minX;
    const right = box.maxX - x;
    const top = z - box.minZ;
    const bottom = box.maxZ - z;
    const m = Math.min(left, right, top, bottom);
    if (m === left) return { dx: -(r + left), dz: 0 };
    if (m === right) return { dx: r + right, dz: 0 };
    if (m === top) return { dx: 0, dz: -(r + top) };
    return { dx: 0, dz: r + bottom };
  }
  const d2 = dx * dx + dz * dz;
  if (d2 > r * r || d2 === 0) return d2 === 0 ? { dx: r, dz: 0 } : null;
  const d = Math.sqrt(d2);
  const push = (r - d) / d;
  return { dx: dx * push, dz: dz * push };
}

export function resolveCar(
  car: CarState,
  radius: number,
  axle: number,
  world: CollisionWorld,
): CollisionHit {
  const hx = Math.sin(car.heading);
  const hz = Math.cos(car.heading);
  const circles = [
    { x: car.x + hx * axle, z: car.z + hz * axle },
    { x: car.x - hx * axle, z: car.z - hz * axle },
  ];
  let hitWall = false;
  const hitObstacles: Obstacle[] = [];
  const seen = new Set<string>();

  for (const c of circles) {
    const hint: Aabb = { minX: c.x - radius, maxX: c.x + radius, minZ: c.z - radius, maxZ: c.z + radius };
    for (const wall of nearby(world.walls, hint)) {
      const push = circleHitsAabb(c.x, c.z, radius, wall);
      if (!push) continue;
      car.x += push.dx;
      car.z += push.dz;
      c.x += push.dx;
      c.z += push.dz;
      hitWall = true;
    }
    for (const ob of world.obstacles) {
      if (!ob.live || seen.has(ob.id) || !overlaps(hint, ob.aabb)) continue;
      const push = circleHitsAabb(c.x, c.z, radius, ob.aabb);
      if (!push) continue;
      seen.add(ob.id);
      hitObstacles.push(ob);
    }
  }
  return { hitWall, obstacles: hitObstacles };
}

function nearby(walls: Aabb[], hint: Aabb): Aabb[] {
  return walls.filter((w) => overlaps(w, hint));
}
