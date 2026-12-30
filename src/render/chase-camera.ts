import { PerspectiveCamera, Vector3 } from "three";
import { CAMERA_FAR, lerp, wrapAngle } from "../core/config";
import type { CarState } from "../vehicle/car";
import type { Aabb } from "../town/collision";

export function createChaseCamera() {
  const camera = new PerspectiveCamera(50, 1, 0.4, CAMERA_FAR);
  camera.position.set(0, 28, 36);
  return camera;
}

export function applyAspect(camera: PerspectiveCamera, width: number, height: number) {
  const aspect = width / Math.max(height, 1);
  camera.aspect = aspect;
  camera.fov = aspect < 1 ? 58 : 46;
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
  let dist = 12.6;
  let height = 3.45;
  const side = 5.2;
  const hx = Math.sin(car.heading);
  const hz = Math.cos(car.heading);
  const sx = -hz;
  const sz = hx;

  const sample = () => ({
    x: car.x - hx * dist + sx * side,
    z: car.z - hz * dist + sz * side,
    y: height + Math.abs(car.speed) * 0.02,
  });

  const blockedAt = (x: number, z: number): boolean => {
    for (const box of occluders) {
      if (segmentHitsAabb(car.x, car.z, x, z, box, 0.25) || pointInAabb(x, z, box, 0.15)) return true;
    }
    return false;
  };

  for (let i = 0; i < 5; i++) {
    const p = sample();
    if (!blockedAt(p.x, p.z)) break;
    dist = Math.max(10.2, dist * 0.96);
    height = Math.min(6.8, height + 0.4);
  }

  let p = sample();
  for (let k = 0; k < 8; k++) {
    if (!occluders.some((box) => pointInAabb(p.x, p.z, box, 0.12))) break;
    p.x += (car.x - p.x) * 0.18;
    p.z += (car.z - p.z) * 0.18;
    p.y = Math.min(9, p.y + 0.4);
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
  followYaw = wrapAngle(followYaw + turn * (1 - Math.exp(-3.4 * dt)));
  const pose = desiredChase({ x: car.x, z: car.z, heading: followYaw, speed: car.speed }, occluders);
  desired.set(pose.x, pose.y, pose.z);
  const k = 1 - Math.exp(-3.8 * dt);
  camera.position.x = lerp(camera.position.x, desired.x, k);
  camera.position.y = lerp(camera.position.y, desired.y, k);
  camera.position.z = lerp(camera.position.z, desired.z, k);
  const hx = Math.sin(followYaw);
  const hz = Math.cos(followYaw);
  look.set(car.x + hx * 1.8, 1.15, car.z + hz * 1.8);
  camera.lookAt(look);
}

export function snapChaseCamera(camera: PerspectiveCamera, car: CarState, occluders: Aabb[]) {
  resetChaseFollow(car.heading);
  const pose = desiredChase(car, occluders);
  camera.position.set(pose.x, pose.y, pose.z);
  const hx = Math.sin(car.heading);
  const hz = Math.cos(car.heading);
  look.set(car.x + hx * 1.8, 1.15, car.z + hz * 1.8);
  camera.lookAt(look);
}
