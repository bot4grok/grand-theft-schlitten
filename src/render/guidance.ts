import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Scene,
  Vector3,
} from "three";
import type { PerspectiveCamera } from "three";
import { chevronPlacements } from "./nav";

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

function chevronGeometry(): BufferGeometry {
  const positions = new Float32Array([
    0, 0, 1.85, 1.15, 0, -0.78, 0, 0, -0.16, 0, 0, 1.85, 0, 0, -0.16, -1.15, 0, -0.78,
  ]);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createRoadArrows(scene: Scene) {
  const geo = chevronGeometry();
  const mat = new MeshBasicMaterial({
    color: 0xffb020,
    fog: false,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    side: DoubleSide,
  });
  const meshes = [0, 1, 2].map(() => {
    const mesh = new Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.position.y = 0.85;
    scene.add(mesh);
    return mesh;
  });

  return {
    sync(carX: number, carZ: number, heading: number, wpX: number, wpZ: number, visible: boolean) {
      if (!visible) {
        for (const mesh of meshes) mesh.visible = false;
        return;
      }
      const spots = chevronPlacements(carX, carZ, heading, wpX, wpZ);
      for (let i = 0; i < meshes.length; i++) {
        const s = spots[i]!;
        const mesh = meshes[i]!;
        mesh.visible = true;
        mesh.position.x = s.x;
        mesh.position.z = s.z;
        mesh.rotation.order = "YXZ";
        mesh.rotation.set(-1.05, s.yaw, 0);
      }
    },
    dispose() {
      for (const mesh of meshes) {
        scene.remove(mesh);
      }
      geo.dispose();
      mat.dispose();
    },
  };
}
