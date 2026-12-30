import {
  Box3,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
  type Group,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export type MeasuredMesh = {
  geometry: BufferGeometry;
  material: MeshLambertMaterial;
  size: Vector3;
  center: Vector3;
};

export type KenneyKit = {
  delivery: Group;
  wheel: MeasuredMesh;
  trees: MeasuredMesh[];
  decoratedTree: MeasuredMesh;
  snowman: MeasuredMesh;
  lights: MeasuredMesh;
};

const BASE = `${import.meta.env.BASE_URL}kenney`;

function lambertFrom(mesh: Mesh): MeshLambertMaterial {
  const src = mesh.material as { map?: { colorSpace: string } | null; color?: { getHex: () => number } };
  const mat = new MeshLambertMaterial({
    map: (src.map as MeshLambertMaterial["map"]) ?? null,
    color: src.color ? src.color.getHex() : 0xffffff,
  });
  if (mat.map) mat.map.colorSpace = SRGBColorSpace;
  mat.emissive.setHex(0x140e08);
  mat.emissiveIntensity = 0.18;
  return mat;
}

function firstMesh(root: Object3D): Mesh {
  let found: Mesh | null = null;
  root.traverse((obj) => {
    if (found) return;
    const mesh = obj as Mesh;
    if (mesh.isMesh) found = mesh;
  });
  if (!found) throw new Error("no mesh");
  return found;
}

function measureMesh(root: Object3D): MeasuredMesh {
  const mesh = firstMesh(root);
  mesh.updateWorldMatrix(true, true);
  const box = new Box3().setFromObject(root);
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const geometry = mesh.geometry.clone();
  geometry.translate(-center.x, -box.min.y, -center.z);
  geometry.computeVertexNormals();
  return {
    geometry,
    material: lambertFrom(mesh),
    size,
    center: new Vector3(0, size.y / 2, 0),
  };
}

async function loadGltf(url: string): Promise<Group> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  gltf.scene.traverse((obj) => {
    const mesh = obj as Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  return gltf.scene;
}

export async function loadKenney(): Promise<KenneyKit> {
  const [
    delivery,
    wheel,
    treeA,
    treeB,
    treeC,
    decorated,
    snowman,
    lights,
  ] = await Promise.all([
    loadGltf(`${BASE}/car/delivery.glb`),
    loadGltf(`${BASE}/car/wheel-dark.glb`),
    loadGltf(`${BASE}/holiday/tree-snow-a.glb`),
    loadGltf(`${BASE}/holiday/tree-snow-b.glb`),
    loadGltf(`${BASE}/holiday/tree-snow-c.glb`),
    loadGltf(`${BASE}/holiday/tree-decorated-snow.glb`),
    loadGltf(`${BASE}/holiday/snowman-hat.glb`),
    loadGltf(`${BASE}/holiday/lights-colored.glb`),
  ]);

  return {
    delivery,
    wheel: measureMesh(wheel),
    trees: [treeA, treeB, treeC].map(measureMesh),
    decoratedTree: measureMesh(decorated),
    snowman: measureMesh(snowman),
    lights: measureMesh(lights),
  };
}
