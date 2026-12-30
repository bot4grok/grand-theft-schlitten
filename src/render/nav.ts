import { wrapAngle } from "../core/config";

/** Taller than cabin walls (~5.9 m) plus gable peak (~3 m). */
export const PILLAR_HEIGHT = 24;
export const PILLAR_NEAR = 18;
export const PILLAR_FAR = 52;

/** Overlay keep-out (0..1, y down): top HUD bar and left compass. */
export const HUD_TOP = 0.14;
export const HUD_COMPASS = { x2: 0.26, y1: 0.22, y2: 0.78 };
const MARKER_R = 0.055;

/** Screen-space compass: 0° is heading-forward (up on the HUD arrow). */
export function screenArrowDeg(heading: number, dx: number, dz: number): number {
  const world = Math.atan2(dx, dz);
  const rel = wrapAngle(world - heading);
  return (rel * 180) / Math.PI;
}

/**
 * Compass from camera view space (x right, camera looks −Z).
 * 0° is on-screen up; a target behind the camera is 180° (down).
 */
export function viewArrowDeg(vx: number, vz: number): number {
  return (Math.atan2(vx, -vz) * 180) / Math.PI;
}

export function cameraHeadingFromLook(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return Math.atan2(toX - fromX, toZ - fromZ);
}

export function isBehindDeg(deg: number): boolean {
  const a = ((deg % 360) + 360) % 360;
  return a > 120 && a < 240;
}

/** Core/halo opacity: full across town, dim next to the van so it does not blind. */
export function pillarOpacity(dist: number): { core: number; halo: number } {
  const t = Math.min(1, Math.max(0, (dist - PILLAR_NEAR) / (PILLAR_FAR - PILLAR_NEAR)));
  return {
    core: 0.08 + 0.84 * t,
    halo: 0.04 + 0.48 * t,
  };
}

function clampToEdge(sx: number, sy: number): { x: number; y: number; deg: number } {
  let x = sx;
  let y = sy;
  if (Math.abs(x) < 1e-6 && Math.abs(y) < 1e-6) {
    x = 0;
    y = -1;
  }
  const ang = Math.atan2(y, x);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const padX = 0.9;
  const padY = 0.72;
  const tx = Math.abs(c) < 1e-6 ? Infinity : padX / Math.abs(c);
  const ty = Math.abs(s) < 1e-6 ? Infinity : padY / Math.abs(s);
  const t = Math.min(tx, ty);
  const ex = c * t;
  const ey = s * t;
  return {
    x: (ex + 1) / 2,
    y: (1 - ey) / 2,
    deg: (Math.atan2(ex, ey) * 180) / Math.PI,
  };
}

/** Slide an edge pip off the compass and top HUD; keep its original pointing deg. */
export function clearOfHud(x: number, y: number): { x: number; y: number } {
  let nx = x;
  let ny = y;
  if (ny < HUD_TOP + MARKER_R) ny = HUD_TOP + MARKER_R;
  const cx2 = HUD_COMPASS.x2 + MARKER_R;
  const cy1 = HUD_COMPASS.y1 - MARKER_R;
  const cy2 = HUD_COMPASS.y2 + MARKER_R;
  if (nx < cx2 && ny > cy1 && ny < cy2) {
    const above = ny - cy1;
    const below = cy2 - ny;
    ny = above <= below ? cy1 : cy2;
    if (ny < HUD_TOP + MARKER_R) ny = cy2;
    nx = Math.min(nx, 0.08);
  }
  nx = Math.min(1 - MARKER_R, Math.max(MARKER_R, nx));
  ny = Math.min(1 - MARKER_R, Math.max(HUD_TOP + MARKER_R, ny));
  return { x: nx, y: ny };
}

function withHudClear(pos: { x: number; y: number; deg: number }): { x: number; y: number; deg: number } {
  const p = clearOfHud(pos.x, pos.y);
  return { x: p.x, y: p.y, deg: pos.deg };
}

/**
 * Screen-edge pip from camera view space (x right, y up, camera looks −Z).
 * Behind the camera always clamps to the bottom arc so “turn around” is obvious.
 */
export function edgeFromView(vx: number, vy: number, vz: number): { x: number; y: number; deg: number } | null {
  const behind = vz > 0;
  let sx: number;
  let sy: number;
  if (behind) {
    sx = vx;
    sy = -Math.hypot(vx, vz);
  } else {
    const d = Math.max(1e-3, -vz);
    sx = vx / d;
    sy = vy / d;
    if (Math.abs(sx) <= 1 && Math.abs(sy) <= 1) return null;
  }
  return withHudClear(clampToEdge(sx, sy));
}

/** NDC helper kept for tests: x −1..1 left/right, y −1..1 bottom/top. */
export function edgeMarkerPos(
  ndcX: number,
  ndcY: number,
  behind: boolean,
): { x: number; y: number; deg: number } | null {
  if (!behind && Math.abs(ndcX) <= 1 && Math.abs(ndcY) <= 1) return null;
  if (behind) return withHudClear(clampToEdge(ndcX, -Math.abs(ndcY) - 1));
  return withHudClear(clampToEdge(ndcX, ndcY));
}
