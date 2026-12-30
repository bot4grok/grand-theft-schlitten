import { PerspectiveCamera, Vector3 } from "three";
import { CAMERA_FAR, lerp, wrapAngle } from "../core/config";
import type { CarState } from "../vehicle/car";
import type { Aabb } from "../town/collision";

export const CHASE_DIST = 19.6;
export const CHASE_HEIGHT = 6.55;
export const CHASE_LOOK = 2.15;
export const CHASE_LOOK_Y = 1.42;

export function createChaseCamera() {
  const camera = new PerspectiveCamera(52, 1, 0.55, CAMERA_FAR);
  camera.position.set(0, 28, 36);
  return camera;
}

export function applyAspect(camera: PerspectiveCamera, width: number, height: number) {
  const aspect = width / Math.max(height, 1);
  camera.aspect = aspect;
  camera.fov = aspect < 1 ? 62 : 56;
  camera.updateProjectionMatrix();
  return aspect;
}

export type ChasePose = { x: number; z: number; heading: number; speed: number };

export function pointInAabb(x: number, z: number, box: Aabb, pad = 0): boolean {
  return x >= box.minX - pad && x <= box.maxX + pad && z >= box.minZ - pad && z <= box.maxZ + pad;
}

/** Liang–Barsky 2D segment vs AABB. */
export function segmentHitsAabb(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: Aabb,
  pad = 0,
): boolean {
  const minX = box.minX - pad;
  const maxX = box.maxX + pad;
  const minZ = box.minZ - pad;
  const maxZ = box.maxZ + pad;
  const dx = bx - ax;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-8) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  return clip(-dx, ax - minX) && clip(dx, maxX - ax) && clip(-dz, az - minZ) && clip(dz, maxZ - az);
}

export function desiredChase(car: ChasePose, occluders: Aabb[]): {
  x: number;
  y: number;
  z: number;
  dist: number;
  height: number;
} {
  let dist = CHASE_DIST;
  let height = CHASE_HEIGHT;

  const sample = (ang: number, d = dist, h = height) => ({
    x: car.x - Math.sin(ang) * d,
    z: car.z - Math.cos(ang) * d,
    y: h + Math.abs(car.speed) * 0.03,
  });

  const blockedAt = (x: number, z: number): boolean => {
    return occluders.some((box) => {
      const w = box.maxX - box.minX;
      const d = box.maxZ - box.minZ;
      if (w > 100 || d > 100) return false;
      return pointInAabb(x, z, box, 0.12) || segmentHitsAabb(car.x, car.z, x, z, box, 0.2);
    });
  };

  let ang = car.heading;
  let p = sample(ang);
  if (blockedAt(p.x, p.z)) {
    let found = false;
    for (let k = 1; k <= 10; k++) {
      const delta = k * 0.18;
      for (const dir of [1, -1]) {
        const a = car.heading + dir * delta;
        const q = sample(a);
        if (!blockedAt(q.x, q.z)) {
          p = q;
          ang = a;
          found = true;
          break;
        }
      }
      if (found) break;
    }
    if (!found) {
      for (let i = 0; i < 6; i++) {
        dist = Math.max(12, dist * 0.9);
        height = Math.min(height, dist * 0.34);
        const q = sample(car.heading, dist, height);
        if (!blockedAt(q.x, q.z)) {
          p = q;
          found = true;
          break;
        }
      }
      if (!found) p = sample(car.heading, dist, height);
    }
  }

  return { x: p.x, y: p.y, z: p.z, dist, height };
}

const look = new Vector3();
const desired = new Vector3();
let followYaw = 0;
let followReady = false;

export function resetChaseFollow(heading: number) {
  followYaw = heading;
  followReady = true;
}

export function updateChaseCamera(
  camera: PerspectiveCamera,
  car: CarState,
  occluders: Aabb[],
  dt: number,
) {
  if (!followReady) {
    followYaw = car.heading;
    followReady = true;
  }
  const turn = wrapAngle(car.heading - followYaw);
  followYaw = wrapAngle(followYaw + turn * (1 - Math.exp(-4.2 * dt)));
  const pose = desiredChase({ x: car.x, z: car.z, heading: followYaw, speed: car.speed }, occluders);
  desired.set(pose.x, pose.y, pose.z);
  const k = 1 - Math.exp(-4.4 * dt);
  camera.position.x = lerp(camera.position.x, desired.x, k);
  camera.position.y = lerp(camera.position.y, desired.y, k);
  camera.position.z = lerp(camera.position.z, desired.z, k);
  const hx = Math.sin(followYaw);
  const hz = Math.cos(followYaw);
  look.set(car.x + hx * CHASE_LOOK * 0.45, CHASE_LOOK_Y, car.z + hz * CHASE_LOOK * 0.45);
  camera.lookAt(look);
}

export function snapChaseCamera(camera: PerspectiveCamera, car: CarState, occluders: Aabb[]) {
  resetChaseFollow(car.heading);
  const pose = desiredChase(car, occluders);
  camera.position.set(pose.x, pose.y, pose.z);
  const hx = Math.sin(car.heading);
  const hz = Math.cos(car.heading);
  look.set(car.x + hx * CHASE_LOOK * 0.45, CHASE_LOOK_Y, car.z + hz * CHASE_LOOK * 0.45);
  camera.lookAt(look);
}
