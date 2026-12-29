import {
  DELIVERY_POINTS,
  DELIVERY_TIME,
  FAST_DELIVERY_TIME,
  FENCE_PENALTY,
  MAX_COMBO,
  SNOWMAN_PENALTY,
  START_SECONDS,
  clamp,
} from "./config";

export type CrashKind = "snowman" | "fence";

export type ScoreState = {
  timeLeft: number;
  score: number;
  combo: number;
  deliveries: number;
  lastDeliveryAt: number | null;
  hitIds: Set<string>;
  ended: boolean;
};

export function createScoreState(): ScoreState {
  return {
    timeLeft: START_SECONDS,
    score: 0,
    combo: 1,
    deliveries: 0,
    lastDeliveryAt: null,
    hitIds: new Set(),
    ended: false,
  };
}

export function fastWindowSeconds(pathLength: number): number {
  return 2 + pathLength / 18;
}

export function tickTimer(state: ScoreState, dt: number, paused: boolean): void {
  if (paused || state.ended) return;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.ended = true;
  }
}

export function applyDelivery(
  state: ScoreState,
  pathLength: number,
  secondsSincePrev: number | null,
): { points: number; timeBonus: number; fast: boolean } {
  const window = fastWindowSeconds(pathLength);
  const fast = secondsSincePrev !== null && secondsSincePrev <= window;
  if (fast) state.combo = Math.min(MAX_COMBO, state.combo + 1);
  else state.combo = 1;
  const points = DELIVERY_POINTS * state.combo;
  const timeBonus = fast ? FAST_DELIVERY_TIME : DELIVERY_TIME;
  state.score += points;
  state.timeLeft = Math.max(0, state.timeLeft + timeBonus);
  state.deliveries += 1;
  return { points, timeBonus, fast };
}

export function applyCrash(state: ScoreState, kind: CrashKind, id: string): number {
  if (state.hitIds.has(id) || state.ended) return 0;
  state.hitIds.add(id);
  const penalty = kind === "snowman" ? SNOWMAN_PENALTY : FENCE_PENALTY;
  state.timeLeft = clamp(state.timeLeft - penalty, 0, 1e9);
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.ended = true;
  }
  return penalty;
}
