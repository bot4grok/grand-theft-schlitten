import type { Rng } from "../core/random";
import type { Town } from "../town/generate";
import type { CarState } from "../vehicle/car";

export type SfxName = "ok" | "fail" | "drop" | "crash" | "start" | "over";

export type JobContext = {
  town: Town;
  complete(result: { points: number; timeBonus: number; fast: boolean; pathLength: number }): void;
  fail(): void;
  playSfx(name: SfxName): void;
};

export type JobModule = {
  readonly id: string;
  start(ctx: JobContext, random: Rng): void;
  update(dt: number, car: CarState): void;
  target(): { x: number; z: number };
  houseId(): number | null;
  pathLength(): number;
  dispose(): void;
};
