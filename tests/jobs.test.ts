import { describe, expect, it } from "vitest";
import { generateTown } from "../src/town/generate";
import { hopCount, pickHouse } from "../src/town/route";

describe("delivery targets", () => {
  it("always returns a reachable house that is not the previous one", () => {
    const town = generateTown(123);
    let prev = pickHouse(town, null, () => 0.4);
    expect(hopCount(prev.path)).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 20; i++) {
      const next = pickHouse(town, prev.house, () => (i * 17 + 3) % 100 / 100);
      expect(next.house.id).not.toBe(prev.house.id);
      expect(hopCount(next.path)).toBeGreaterThanOrEqual(1);
      expect(hopCount(next.path)).toBeLessThanOrEqual(3);
      prev = next;
    }
  });
});
