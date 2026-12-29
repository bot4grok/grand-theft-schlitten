import { PerspectiveCamera, Vector3 } from "three";
import { CAMERA_FAR, lerp } from "../core/config";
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
  camera.fov = aspect < 1 ? 64 : 50;
  camera.updateProjectionMatrix();
  return aspect;
}

const look = new Vector3();
const desired = new Vector3();

export function updateChaseCamera(
  camera: PerspectiveCamera,
  car: CarState,
  walls: Aabb[],
  dt: number,
) {
  const back = 11;
  let height = 7.2;
  const hx = Math.sin(car.heading);
  const hz = Math.cos(car.heading);
  let dist = back;
  for (const w of walls) {
    const camX = car.x - hx * dist;
    const camZ = car.z - hz * dist;
    if (segmentHits(car.x, car.z, camX, camZ, w)) {
      dist = Math.max(5.5, dist * 0.82);
      height = 8.6;
    }
  }
  desired.set(car.x - hx * dist, height + Math.abs(car.speed) * 0.04, car.z - hz * dist);
  const k = 1 - Math.exp(-5.2 * dt);
  camera.position.x = lerp(camera.position.x, desired.x, k);
  camera.position.y = lerp(camera.position.y, desired.y, k);
  camera.position.z = lerp(camera.position.z, desired.z, k);
  look.set(car.x + hx * 6, 1.2, car.z + hz * 6);
  camera.lookAt(look);
}

function segmentHits(ax: number, az: number, bx: number, bz: number, box: Aabb): boolean {
  const minX = Math.min(ax, bx);
  const maxX = Math.max(ax, bx);
  const minZ = Math.min(az, bz);
  const maxZ = Math.max(az, bz);
  return minX <= box.maxX && maxX >= box.minX && minZ <= box.maxZ && maxZ >= box.minZ;
}
