import { PerspectiveCamera } from "three";

export const CAMERA_FAR = 118;
export const FOG_NEAR = 60;
export const FOG_FAR = 110;

export function createChaseCamera() {
  const camera = new PerspectiveCamera(50, 1, 0.5, CAMERA_FAR);
  camera.position.set(0, 42, 78);
  camera.lookAt(0, 0, 0);
  return camera;
}

export function applyAspect(camera: PerspectiveCamera, width: number, height: number) {
  const aspect = width / Math.max(height, 1);
  camera.aspect = aspect;
  camera.fov = aspect < 1 ? 62 : 50;
  camera.updateProjectionMatrix();
  return aspect;
}
