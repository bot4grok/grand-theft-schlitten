export type Rng = {
  readonly seed: number;
  next(): number;
  float(min: number, max: number): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  sign(): 1 | -1;
};

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    seed: seed >>> 0,
    next,
    float(min, max) {
      return min + (max - min) * next();
    },
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(items) {
      return items[Math.floor(next() * items.length)] ?? items[0];
    },
    sign() {
      return next() < 0.5 ? -1 : 1;
    },
  };
}

export function parseSeedParam(search: string): number | null {
  const raw = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("seed");
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return n >>> 0;
}

export function freshSeed(): number {
  const n = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  return n === 0 ? 1 : n;
}

export function createShuffleBag<T>(items: readonly T[], rng: Rng) {
  let bag: T[] = [];

  function refill() {
    bag = items.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      const a = bag[i];
      const b = bag[j];
      if (a === undefined || b === undefined) continue;
      bag[i] = b;
      bag[j] = a;
    }
  }

  return {
    next(): T {
      if (items.length === 0) {
        throw new Error("shuffle bag is empty");
      }
      if (bag.length === 0) refill();
      return bag.pop() as T;
    },
  };
}
