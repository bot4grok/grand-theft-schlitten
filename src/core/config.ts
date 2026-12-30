export const BLOCK_SIZE = 30;
export const GRID_SIZE = 4;
export const STREET_WIDTH = 10;

export const START_SECONDS = 180;
export const DELIVERY_TIME = 4;
export const FAST_DELIVERY_TIME = 5;
export const DELIVERY_POINTS = 100;
export const MAX_COMBO = 4;
export const SNOWMAN_PENALTY = 2;
export const FENCE_PENALTY = 3;

export const IMPULSE_DEG = 30;
export const IMPULSE_TIME = 0.35;
export const MAX_QUEUED_DEG = 180;
export const TAP_DELAY = 0.08;

export const CAR_RADIUS = 1.15;
export const CAR_AXLE = 1.55;
export const CAR_MAX_SPEED = 15;
export const CAR_REVERSE_SPEED = 8;
export const CAR_ACCEL = 18;
export const CAR_BRAKE = 38;
export const CAR_COAST = 10;
export const CAR_STEER = 1.58;
export const CAR_STEER_SMOOTH = 11;
export const CAR_SLIP = 18;

export const FOG_COLOR = 0x5e73ad;
export const FOG_NEAR = 48;
export const FOG_FAR = 155;
export const CAMERA_FAR = 220;

export const HIGHSCORE_KEY = "grand-theft-schlitten.highscore";

export function townExtent(): number {
  return GRID_SIZE * BLOCK_SIZE + (GRID_SIZE + 1) * STREET_WIDTH;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds - 1e-6));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}
