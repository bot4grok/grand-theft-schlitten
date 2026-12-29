import { GRID_SIZE } from "../core/config";
import type { House, StreetNode, Town } from "./generate";

export type PathPoint = { x: number; z: number };

function key(i: number, j: number): string {
  return `${i},${j}`;
}

function neighbors(i: number, j: number): { i: number; j: number }[] {
  const out: { i: number; j: number }[] = [];
  if (i > 0) out.push({ i: i - 1, j });
  if (i < GRID_SIZE) out.push({ i: i + 1, j });
  if (j > 0) out.push({ i, j: j - 1 });
  if (j < GRID_SIZE) out.push({ i, j: j + 1 });
  return out;
}

function nodeAt(town: Town, i: number, j: number): StreetNode {
  return town.nodes[j * (GRID_SIZE + 1) + i]!;
}

export function nearestNode(town: Town, x: number, z: number): StreetNode {
  let best = town.nodes[0]!;
  let bestD = Infinity;
  for (const n of town.nodes) {
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bestD) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

export function houseNode(town: Town, house: House): StreetNode {
  return nearestNode(town, house.door.x, house.door.z);
}

export function shortestPath(town: Town, from: StreetNode, to: StreetNode): StreetNode[] {
  if (from.i === to.i && from.j === to.j) return [from];
  const start = key(from.i, from.j);
  const goal = key(to.i, to.j);
  const prev = new Map<string, string>();
  const q: string[] = [start];
  const seen = new Set<string>([start]);
  const parse = (s: string) => {
    const [a, b] = s.split(",");
    return { i: Number(a), j: Number(b) };
  };
  while (q.length) {
    const cur = q.shift()!;
    if (cur === goal) break;
    const c = parse(cur);
    for (const n of neighbors(c.i, c.j)) {
      const k = key(n.i, n.j);
      if (seen.has(k)) continue;
      seen.add(k);
      prev.set(k, cur);
      q.push(k);
    }
  }
  if (!seen.has(goal)) return [from];
  const chain: StreetNode[] = [];
  let k = goal;
  while (k !== start) {
    const p = parse(k);
    chain.push(nodeAt(town, p.i, p.j));
    k = prev.get(k) ?? start;
  }
  chain.push(from);
  chain.reverse();
  return chain;
}

export function pathLength(path: PathPoint[]): number {
  let d = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    d += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return d;
}

export function hopCount(path: StreetNode[]): number {
  return Math.max(0, path.length - 1);
}

export function nextWaypoint(path: StreetNode[], x: number, z: number): PathPoint | null {
  if (path.length === 0) return null;
  if (path.length === 1) return path[0]!;
  let i = 0;
  let best = Infinity;
  for (let n = 0; n < path.length; n++) {
    const p = path[n]!;
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) {
      best = d;
      i = n;
    }
  }
  return path[Math.min(path.length - 1, i + 1)] ?? path[path.length - 1]!;
}

export function pickHouse(
  town: Town,
  from: House | null,
  rngNext: () => number,
): { house: House; path: StreetNode[]; length: number } {
  const origin = from ? houseNode(town, from) : nearestNode(town, town.spawn.x, town.spawn.z);
  const candidates: { house: House; path: StreetNode[]; hops: number; length: number }[] = [];
  for (const house of town.houses) {
    if (from && house.id === from.id) continue;
    const path = shortestPath(town, origin, houseNode(town, house));
    const hops = hopCount(path);
    if (hops < 1 || hops > 3) continue;
    candidates.push({ house, path, hops, length: pathLength(path) });
  }
  const pool = candidates.length > 0 ? candidates : town.houses
    .filter((h) => !from || h.id !== from.id)
    .map((house) => {
      const path = shortestPath(town, origin, houseNode(town, house));
      return { house, path, hops: hopCount(path), length: pathLength(path) };
    });
  const choice = pool[Math.floor(rngNext() * pool.length)] ?? pool[0]!;
  return { house: choice.house, path: choice.path, length: choice.length };
}
