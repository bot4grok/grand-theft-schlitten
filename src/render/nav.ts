import { wrapAngle } from "../core/config";

/** Taller than cabin walls (~5.9 m) plus gable peak (~3 m). */
export const PILLAR_HEIGHT = 24;
export const PILLAR_NEAR = 18;
export const PILLAR_FAR = 52;

/** Screen-space / van-relative compass: 0° is heading-forward (up on the HUD arrow). */
export function screenArrowDeg(heading: number, dx: number, dz: number): number {
  const world = Math.atan2(dx, dz);
  const rel = wrapAngle(world - heading);
  return (rel * 180) / Math.PI;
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
    halo: 0.02 + 0.4 * t,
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
  const padY = 0.78;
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
  return clampToEdge(sx, sy);
}

/** NDC helper kept for tests: x −1..1 left/right, y −1..1 bottom/top. */
export function edgeMarkerPos(
  ndcX: number,
  ndcY: number,
  behind: boolean,
): { x: number; y: number; deg: number } | null {
  if (!behind && Math.abs(ndcX) <= 1 && Math.abs(ndcY) <= 1) return null;
  if (behind) return clampToEdge(ndcX, -Math.abs(ndcY) - 1);
  return clampToEdge(ndcX, ndcY);
}

const CHEVRON_START = 5.6;
const CHEVRON_GAP = 4.2;
const CHEVRON_RIGHT = 2.9;

/** Three chevrons on the street to the van's right, yawed toward the next waypoint. */
export function chevronPlacements(
  carX: number,
  carZ: number,
  heading: number,
  wpX: number,
  wpZ: number,
): { x: number; z: number; yaw: number }[] {
  const yaw = Math.atan2(wpX - carX, wpZ - carZ);
  const fx = Math.sin(heading);
  const fz = Math.cos(heading);
  const rx = Math.cos(heading);
  const rz = -Math.sin(heading);
  return [0, 1, 2].map((i) => {
    const d = CHEVRON_START + i * CHEVRON_GAP;
    return {
      x: carX + fx * d + rx * CHEVRON_RIGHT,
      z: carZ + fz * d + rz * CHEVRON_RIGHT,
      yaw,
    };
  });
}
