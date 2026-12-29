import { describe, expect, it } from "vitest";
import { createRng, createShuffleBag, freshSeed, parseSeedParam } from "../src/core/random";

describe("seeded rng", () => {
  it("replays the same numbers for the same seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = [a.next(), a.float(1, 3), a.int(0, 10), a.pick(["r", "g", "b"]), a.sign()];
    const seqB = [b.next(), b.float(1, 3), b.int(0, 10), b.pick(["r", "g", "b"]), b.sign()];
    expect(seqA).toEqual(seqB);
  });

  it("gives a different stream for a different seed", () => {
    const a = createRng(1);
    const b = createRng(99);
    const seqA = Array.from({ length: 8 }, () => a.next());
    const seqB = Array.from({ length: 8 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it("reads an optional URL seed and ignores junk", () => {
    expect(parseSeedParam("?seed=123")).toBe(123);
    expect(parseSeedParam("debug=1&seed=7")).toBe(7);
    expect(parseSeedParam("?debug=1")).toBeNull();
    expect(parseSeedParam("?seed=nope")).toBeNull();
  });

  it("mints a nonzero fresh seed and does not collapse to one value", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 24; i++) seen.add(freshSeed());
    expect([...seen].every((n) => n > 0)).toBe(true);
    expect(seen.size).toBeGreaterThan(8);
  });

  it("draws every bag item once before repeating, same seed same order", () => {
    const items = ["a", "b", "c", "d"] as const;
    const bagA = createShuffleBag(items, createRng(9));
    const bagB = createShuffleBag(items, createRng(9));
    const firstA = [bagA.next(), bagA.next(), bagA.next(), bagA.next()];
    const firstB = [bagB.next(), bagB.next(), bagB.next(), bagB.next()];
    expect(firstA).toEqual(firstB);
    expect([...firstA].sort()).toEqual([...items]);
    const secondA = [bagA.next(), bagA.next(), bagA.next(), bagA.next()];
    expect([...secondA].sort()).toEqual([...items]);
  });
});
