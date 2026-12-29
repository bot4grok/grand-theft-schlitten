import {
  BoxGeometry,
  BufferAttribute,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  Scene,
  Vector3,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BLOCK_SIZE, GRID_SIZE, STREET_WIDTH, townExtent } from "../core/config";
import type { Obstacle } from "./collision";
import { blockOrigin, type House, type Town } from "./generate";

const SNOW = 0xe7eef6;
const STREET = 0xb7c4d4;
const CURB = 0xd5deea;
const TREE = 0x2f5c3e;
const TRUNK = 0x5a3a28;
const FENCE = 0x8a5a3a;
const LAMP = 0x2a2f38;

function paint(geo: BufferGeometry, hex: number): BufferGeometry {
  const color = new Color(hex);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute("color", new BufferAttribute(colors, 3));
  return geo;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): BufferGeometry {
  const g = new BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paint(g, hex);
}

function cone(r: number, h: number, sides: number, x: number, y: number, z: number, hex: number, rotY = 0): BufferGeometry {
  const g = new ConeGeometry(r, h, sides);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return paint(g, hex);
}

function cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, hex: number): BufferGeometry {
  const g = new CylinderGeometry(rt, rb, h, 6);
  g.translate(x, y, z);
  return paint(g, hex);
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error("merge failed");
  return merged;
}

function houseParts(house: House, lit: BufferGeometry[], lights: { x: number; y: number; z: number; c: number }[]) {
  const { aabb, height, color, roof, trim, facing } = house;
  const cx = (aabb.minX + aabb.maxX) / 2;
  const cz = (aabb.minZ + aabb.maxZ) / 2;
  const w = aabb.maxX - aabb.minX;
  const d = aabb.maxZ - aabb.minZ;
  const parts: BufferGeometry[] = [];
  parts.push(box(w, height, d, cx, height / 2, cz, color));
  parts.push(cone(Math.max(w, d) * 0.62, 3.4, 4, cx, height + 1.6, cz, roof, Math.PI / 4));
  const chimneyH = 2.2;
  parts.push(box(0.85, chimneyH, 0.85, house.chimney.x, height + 2.4, house.chimney.z, 0x6a5048));
  parts.push(box(1.1, 0.2, 1.1, house.chimney.x, height + 3.5, house.chimney.z, 0x3b332e));

  const fw = facing === 1 || facing === 3 ? d : w;
  const doorW = 1.35;
  const doorH = 2.3;
  const door = offset(cx, cz, facing, w, d, 0.12);
  parts.push(box(
    facing === 1 || facing === 3 ? 0.16 : doorW,
    doorH,
    facing === 1 || facing === 3 ? doorW : 0.16,
    door.x,
    doorH / 2,
    door.z,
    0x3a241c,
  ));
  parts.push(box(
    facing === 1 || facing === 3 ? 0.2 : 0.7,
    0.7,
    facing === 1 || facing === 3 ? 0.7 : 0.2,
    door.x,
    3.4,
    door.z,
    0x1d6b3a,
  ));

  const win = 1.15;
  for (const side of [-1, 1]) {
    const p = offset(cx, cz, facing, w, d, 0.08, side * fw * 0.28);
    const wx = facing === 1 || facing === 3 ? p.x : p.x;
    const wz = p.z;
    parts.push(box(
      facing === 1 || facing === 3 ? 0.12 : win + 0.18,
      win + 0.18,
      facing === 1 || facing === 3 ? win + 0.18 : 0.12,
      wx,
      3.6,
      wz,
      trim,
    ));
    lit.push(box(
      facing === 1 || facing === 3 ? 0.08 : win,
      win,
      facing === 1 || facing === 3 ? win : 0.08,
      wx,
      3.6,
      wz,
      0xffd27a,
    ));
    if (height > 7.4) {
      const p2 = offset(cx, cz, facing, w, d, 0.08, side * fw * 0.22);
      lit.push(box(
        facing === 1 || facing === 3 ? 0.08 : win * 0.85,
        win * 0.7,
        facing === 1 || facing === 3 ? win * 0.85 : 0.08,
        p2.x,
        6.2,
        p2.z,
        0xffc45c,
      ));
    }
  }

  const cols = [0xff3b3b, 0x3bff6a, 0xffd24a, 0x7ab8ff];
  const eaves = height + 0.12;
  for (let i = 0; i < 7; i++) {
    const t = i / 6 - 0.5;
    const p = offset(cx, cz, facing, w, d, 0.06, t * fw * 0.86);
    lights.push({ x: p.x, y: eaves, z: p.z, c: cols[i % cols.length]! });
  }
  return parts;
}

function offset(
  cx: number,
  cz: number,
  facing: number,
  w: number,
  d: number,
  extra: number,
  along = 0,
): { x: number; z: number } {
  if (facing === 0) return { x: cx + along, z: cz - d / 2 - extra };
  if (facing === 2) return { x: cx + along, z: cz + d / 2 + extra };
  if (facing === 1) return { x: cx + w / 2 + extra, z: cz + along };
  return { x: cx - w / 2 - extra, z: cz + along };
}

function groundParts(): BufferGeometry[] {
  const e = townExtent();
  const parts: BufferGeometry[] = [];
  const ground = new PlaneGeometry(e + 40, e + 40, 1, 1);
  ground.rotateX(-Math.PI / 2);
  ground.translate(0, 0, 0);
  parts.push(paint(ground, SNOW));
  const street = new PlaneGeometry(e, e, 1, 1);
  street.rotateX(-Math.PI / 2);
  street.translate(0, 0.02, 0);
  parts.push(paint(street, STREET));
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const o = blockOrigin(col, row);
      parts.push(box(BLOCK_SIZE, 0.28, BLOCK_SIZE, o.x + BLOCK_SIZE / 2, 0.16, o.z + BLOCK_SIZE / 2, SNOW));
    }
  }
  const half = e / 2;
  const t = 1.1;
  parts.push(box(e + t * 2, 0.7, t, 0, 0.35, -half - t / 2, CURB));
  parts.push(box(e + t * 2, 0.7, t, 0, 0.35, half + t / 2, CURB));
  parts.push(box(t, 0.7, e, -half - t / 2, 0.35, 0, CURB));
  parts.push(box(t, 0.7, e, half + t / 2, 0.35, 0, CURB));
  return parts;
}

function treesAndLamps(town: Town, lit: BufferGeometry[]): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const rng = (n: number) => {
    const x = Math.sin(n * 127.1 + town.seed * 0.001) * 43758.5453;
    return x - Math.floor(x);
  };
  let k = 1;
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const o = blockOrigin(col, row);
      const n = 2 + Math.floor(rng(k++) * 2);
      for (let i = 0; i < n; i++) {
        const x = o.x + 3 + rng(k++) * (BLOCK_SIZE - 6);
        const z = o.z + 3 + rng(k++) * (BLOCK_SIZE - 6);
        parts.push(cyl(0.28, 0.34, 1.2, x, 0.6, z, TRUNK));
        parts.push(cone(1.6, 3.2, 5, x, 2.6, z, TREE));
        parts.push(cone(1.2, 2.4, 5, x, 4.2, z, 0x3a7048));
      }
      const lamp = {
        x: o.x - STREET_WIDTH * 0.32,
        z: o.z - STREET_WIDTH * 0.32,
      };
      parts.push(cyl(0.12, 0.18, 5.2, lamp.x, 2.6, lamp.z, LAMP));
      parts.push(box(0.7, 0.25, 0.7, lamp.x, 5.35, lamp.z, 0x1c2026));
      lit.push(box(0.55, 0.35, 0.55, lamp.x, 5.15, lamp.z, 0xffe6a8));
    }
  }
  return parts;
}

export type TownView = {
  group: Group;
  snowmen: InstancedMesh;
  fences: InstancedMesh;
  lights: InstancedMesh;
  obstacleIndex: Map<string, { mesh: InstancedMesh; index: number }>;
  chimneys: { x: number; y: number; z: number }[];
  dispose: () => void;
};

export function addTownView(scene: Scene, town: Town): TownView {
  const group = new Group();
  const staticParts: BufferGeometry[] = [...groundParts()];
  const lit: BufferGeometry[] = [];
  const bulbs: { x: number; y: number; z: number; c: number }[] = [];
  const chimneys: { x: number; y: number; z: number }[] = [];

  for (const house of town.houses) {
    staticParts.push(...houseParts(house, lit, bulbs));
    chimneys.push({ x: house.chimney.x, y: house.height + 3.6, z: house.chimney.z });
  }
  staticParts.push(...treesAndLamps(town, lit));

  const townMesh = new Mesh(merge(staticParts), new MeshLambertMaterial({ vertexColors: true }));
  townMesh.castShadow = true;
  townMesh.receiveShadow = true;
  group.add(townMesh);

  const windowMesh = new Mesh(merge(lit), new MeshBasicMaterial({ vertexColors: true }));
  group.add(windowMesh);

  const lightMesh = new InstancedMesh(
    new BoxGeometry(0.22, 0.22, 0.22),
    new MeshBasicMaterial(),
    Math.max(1, bulbs.length),
  );
  const dummy = new Matrix4();
  const color = new Color();
  bulbs.forEach((b, i) => {
    dummy.makeTranslation(b.x, b.y, b.z);
    lightMesh.setMatrixAt(i, dummy);
    lightMesh.setColorAt(i, color.setHex(b.c));
  });
  lightMesh.instanceMatrix.needsUpdate = true;
  if (lightMesh.instanceColor) lightMesh.instanceColor.needsUpdate = true;
  group.add(lightMesh);

  const snowmenObs = town.obstacles.filter((o) => o.kind === "snowman");
  const fenceObs = town.obstacles.filter((o) => o.kind === "fence");
  const snowmen = makeSnowmen(snowmenObs);
  const fences = makeFences(fenceObs);
  group.add(snowmen, fences);

  const obstacleIndex = new Map<string, { mesh: InstancedMesh; index: number }>();
  snowmenObs.forEach((o, i) => obstacleIndex.set(o.id, { mesh: snowmen, index: i }));
  fenceObs.forEach((o, i) => obstacleIndex.set(o.id, { mesh: fences, index: i }));

  scene.add(group);
  return {
    group,
    snowmen,
    fences,
    lights: lightMesh,
    obstacleIndex,
    chimneys,
    dispose() {
      scene.remove(group);
      group.traverse((obj) => {
        const mesh = obj as Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      });
    },
  };
}

function makeSnowmen(list: Obstacle[]): InstancedMesh {
  const body = merge([
    paint(new CylinderGeometry(0.55, 0.7, 0.9, 7).translate(0, 0.45, 0), SNOW),
    paint(new CylinderGeometry(0.4, 0.5, 0.7, 7).translate(0, 1.15, 0), SNOW),
    paint(new CylinderGeometry(0.28, 0.32, 0.5, 7).translate(0, 1.7, 0), SNOW),
    paint(new ConeGeometry(0.08, 0.35, 5).rotateZ(-Math.PI / 2).translate(0.38, 1.68, 0), 0xe07020),
    paint(new BoxGeometry(0.45, 0.18, 0.45).translate(0, 1.96, 0), 0x1c1c1c),
  ]);
  const mesh = new InstancedMesh(body, new MeshLambertMaterial({ vertexColors: true }), Math.max(1, list.length));
  mesh.castShadow = true;
  const m = new Matrix4();
  list.forEach((o, i) => {
    const x = (o.aabb.minX + o.aabb.maxX) / 2;
    const z = (o.aabb.minZ + o.aabb.maxZ) / 2;
    m.makeTranslation(x, 0, z);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function makeFences(list: Obstacle[]): InstancedMesh {
  const slat = merge([
    box(0.12, 1.15, 0.12, -0.7, 0.55, 0, FENCE),
    box(0.12, 1.15, 0.12, 0, 0.55, 0, FENCE),
    box(0.12, 1.15, 0.12, 0.7, 0.55, 0, FENCE),
    box(1.7, 0.12, 0.08, 0, 0.7, 0, FENCE),
    box(1.7, 0.12, 0.08, 0, 1.05, 0, FENCE),
  ]);
  const mesh = new InstancedMesh(slat, new MeshLambertMaterial({ vertexColors: true }), Math.max(1, list.length));
  mesh.castShadow = true;
  const m = new Matrix4();
  const q = new Quaternion();
  const s = new Vector3(1, 1, 1);
  const p = new Vector3();
  list.forEach((o, i) => {
    const x = (o.aabb.minX + o.aabb.maxX) / 2;
    const z = (o.aabb.minZ + o.aabb.maxZ) / 2;
    const alongZ = o.aabb.maxZ - o.aabb.minZ > o.aabb.maxX - o.aabb.minX;
    q.setFromAxisAngle(new Vector3(0, 1, 0), alongZ ? 0 : Math.PI / 2);
    p.set(x, 0, z);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

export function setInstanceHidden(mesh: InstancedMesh, index: number) {
  const m = new Matrix4().makeScale(0, 0, 0);
  mesh.setMatrixAt(index, m);
  mesh.instanceMatrix.needsUpdate = true;
}

export function setInstanceTipped(
  mesh: InstancedMesh,
  index: number,
  x: number,
  z: number,
  yaw: number,
  tilt: number,
  sink: number,
) {
  const m = new Matrix4();
  const q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), tilt);
  const y = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw);
  q.premultiply(y);
  m.compose(new Vector3(x, sink, z), q, new Vector3(1, 1, 1));
  mesh.setMatrixAt(index, m);
  mesh.instanceMatrix.needsUpdate = true;
}
