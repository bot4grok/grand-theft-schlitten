import { afterEach, describe, expect, it } from "vitest";
import { HIGHSCORE_KEY } from "../src/core/config";
import { loadHighScore, saveHighScore } from "../src/save/highscore";

const mem = new Map<string, string>();

const fake = {
  getItem(key: string) {
    return mem.get(key) ?? null;
  },
  setItem(key: string, value: string) {
    mem.set(key, value);
  },
  removeItem(key: string) {
    mem.delete(key);
  },
};

describe("local highscore", () => {
  afterEach(() => mem.clear());

  it("starts at 0 and keeps the best score across save/load", () => {
    Object.assign(globalThis, { localStorage: fake });
    expect(loadHighScore()).toBe(0);
    expect(saveHighScore(250)).toBe(250);
    expect(loadHighScore()).toBe(250);
    expect(saveHighScore(80)).toBe(250);
    expect(mem.get(HIGHSCORE_KEY)).toBe("250");
  });
});
