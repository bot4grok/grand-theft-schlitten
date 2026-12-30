import { Vector3 } from "three";
import type { PerspectiveCamera } from "three";

const _world = new Vector3();
const _view = new Vector3();

export function projectView(
  camera: PerspectiveCamera,
  x: number,
  y: number,
  z: number,
): { vx: number; vy: number; vz: number } {
  camera.updateMatrixWorld();
  _world.set(x, y, z);
  _view.copy(_world).applyMatrix4(camera.matrixWorldInverse);
  return { vx: _view.x, vy: _view.y, vz: _view.z };
}
