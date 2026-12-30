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
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BLOCK_SIZE, GRID_SIZE, STREET_WIDTH, townExtent } from "../core/config";
import type { Obstacle } from "./collision";
import { blockOrigin, type House, type Town } from "./generate";

const SNOW = 0xe4edf6;
const STREET = 0xb7c6d8;
const CURB = 0xe4edf6;
const TREE = 0x2d6b42;
const TREE_SNOW = 0xf4f8fc;
const TRUNK = 0x6a4028;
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
  const roofR = Math.max(w, d) * 0.68;
  parts.push(cone(roofR, 3.6, 4, cx, height + 1.7, cz, roof, Math.PI / 4));
  parts.push(cone(roofR * 0.92, 1.35, 4, cx, height + 2.85, cz, SNOW, Math.PI / 4));
  parts.push(box(w + 0.35, 0.22, d + 0.35, cx, height + 0.12, cz, SNOW));
  const chimneyH = 2.4;
  parts.push(box(0.95, chimneyH, 0.95, house.chimney.x, height + 2.55, house.chimney.z, 0x6a5048));
  parts.push(box(1.25, 0.28, 1.25, house.chimney.x, height + 3.75, house.chimney.z, 0x3b332e));
  parts.push(box(1.35, 0.16, 1.35, house.chimney.x, height + 3.95, house.chimney.z, SNOW));

  const fw = facing === 1 || facing === 3 ? d : w;
  const doorW = 1.45;
  const doorH = 2.45;
  const door = offset(cx, cz, facing, w, d, 0.16);
  parts.push(box(
    facing === 1 || facing === 3 ? 0.18 : doorW,
    doorH,
    facing === 1 || facing === 3 ? doorW : 0.18,
    door.x,
    doorH / 2,
    door.z,
    0x3a241c,
  ));
  parts.push(box(
    facing === 1 || facing === 3 ? 0.22 : 0.85,
    0.85,
    facing === 1 || facing === 3 ? 0.85 : 0.22,
    door.x,
    3.55,
    door.z,
    0x1d6b3a,
  ));

  const win = 1.55;
  for (const side of [-1, 1]) {
    const p = offset(cx, cz, facing, w, d, 0.22, side * fw * 0.28);
    parts.push(box(
      facing === 1 || facing === 3 ? 0.16 : win + 0.28,
      win + 0.28,
      facing === 1 || facing === 3 ? win + 0.28 : 0.16,
      p.x,
      3.55,
      p.z,
      trim,
    ));
    lit.push(box(
      facing === 1 || facing === 3 ? 0.22 : win,
      win,
      facing === 1 || facing === 3 ? win : 0.22,
      p.x,
      3.55,
      p.z,
      0xf0c56a,
    ));
    parts.push(box(
      facing === 1 || facing === 3 ? 0.08 : 0.08,
      win,
      facing === 1 || facing === 3 ? win : 0.08,
      p.x,
      3.55,
      p.z,
      0x5a4030,
    ));
    if (height > 7.2) {
      const p2 = offset(cx, cz, facing, w, d, 0.22, side * fw * 0.2);
      lit.push(box(
        facing === 1 || facing === 3 ? 0.2 : win * 0.9,
        win * 0.78,
        facing === 1 || facing === 3 ? win * 0.9 : 0.2,
        p2.x,
        6.35,
        p2.z,
        0xe8b45a,
      ));
    }
  }

  const cols = [0xff3b3b, 0x3bff6a, 0xffd24a, 0x7ab8ff];
  const eaves = height + 0.28;
  for (let i = 0; i < 11; i++) {
    const t = i / 10 - 0.5;
    const p = offset(cx, cz, facing, w, d, 0.18, t * fw * 0.9);
    lights.push({ x: p.x, y: eaves, z: p.z, c: cols[i % cols.length]! });
  }
  for (let i = 0; i < 5; i++) {
    const t = i / 4 - 0.5;
    const left = offset(cx, cz, (facing + 1) % 4, w, d, 0.18, t * (facing === 1 || facing === 3 ? w : d) * 0.72);
    lights.push({ x: left.x, y: eaves, z: left.z, c: cols[(i + 2) % cols.length]! });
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
      const cx = o.x + BLOCK_SIZE / 2;
      const cz = o.z + BLOCK_SIZE / 2;
      parts.push(box(BLOCK_SIZE, 0.28, BLOCK_SIZE, cx, 0.16, cz, SNOW));
      parts.push(box(BLOCK_SIZE, 0.38, 1.05, cx, 0.2, o.z + 0.4, SNOW));
      parts.push(box(BLOCK_SIZE, 0.38, 1.05, cx, 0.2, o.z + BLOCK_SIZE - 0.4, SNOW));
      parts.push(box(1.05, 0.38, BLOCK_SIZE, o.x + 0.4, 0.2, cz, SNOW));
      parts.push(box(1.05, 0.38, BLOCK_SIZE, o.x + BLOCK_SIZE - 0.4, 0.2, cz, SNOW));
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

function treeAt(
  parts: BufferGeometry[],
  x: number,
  z: number,
  scale: number,
  snow = true,
) {
  parts.push(cyl(0.32 * scale, 0.4 * scale, 1.4 * scale, x, 0.7 * scale, z, TRUNK));
  parts.push(cone(1.85 * scale, 3.6 * scale, 6, x, 2.7 * scale, z, TREE));
  parts.push(cone(1.4 * scale, 2.7 * scale, 6, x, 4.5 * scale, z, 0x3d7a4c));
  parts.push(cone(0.95 * scale, 2.1 * scale, 6, x, 6.1 * scale, z, 0x458656));
  if (snow) {
    parts.push(cone(0.7 * scale, 1.1 * scale, 6, x, 7.05 * scale, z, TREE_SNOW));
    parts.push(cone(1.15 * scale, 0.55 * scale, 6, x, 4.9 * scale, z, TREE_SNOW));
  }
}

function treesAndLamps(
  town: Town,
  lit: BufferGeometry[],
  lights: { x: number; y: number; z: number; c: number }[],
): BufferGeometry[] {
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
        treeAt(parts, x, z, 1.15 + rng(k++) * 0.35);
      }
      const lamp = {
        x: o.x - STREET_WIDTH * 0.38,
        z: o.z - STREET_WIDTH * 0.38,
      };
      parts.push(cyl(0.14, 0.2, 5.6, lamp.x, 2.8, lamp.z, LAMP));
      parts.push(box(0.85, 0.3, 0.85, lamp.x, 5.7, lamp.z, 0x1c2026));
      lit.push(box(0.7, 0.45, 0.7, lamp.x, 5.5, lamp.z, 0xffe6a8));
      treeAt(parts, o.x + BLOCK_SIZE / 2, o.z + 2.55, 1.45);
      treeAt(parts, o.x + BLOCK_SIZE / 2, o.z + BLOCK_SIZE - 2.55, 1.45);
      treeAt(parts, o.x + 2.55, o.z + BLOCK_SIZE / 2, 1.45);
      treeAt(parts, o.x + BLOCK_SIZE - 2.55, o.z + BLOCK_SIZE / 2, 1.45);
    }
  }
  const plaza = blockOrigin(1, 1);
  const px = plaza.x + BLOCK_SIZE / 2;
  const pz = plaza.z + 2.6;
  treeAt(parts, px, pz, 2.15);
  const cols = [0xff3b3b, 0x3bff6a, 0xffd24a, 0x7ab8ff, 0xff8ad4];
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2;
    const ring = 1.1 + (i % 3) * 0.85;
    const y = 3.2 + (i % 7) * 0.95;
    lights.push({
      x: px + Math.cos(ang) * ring,
      y,
      z: pz + Math.sin(ang) * ring,
      c: cols[i % cols.length]!,
    });
  }
  lit.push(box(0.55, 0.55, 0.55, px, 8.6, pz, 0xfff4c2));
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
    chimneys.push({ x: house.chimney.x, y: house.height + 4.1, z: house.chimney.z });
  }
  staticParts.push(...treesAndLamps(town, lit, bulbs));

  const townMesh = new Mesh(merge(staticParts), new MeshLambertMaterial({ vertexColors: true }));
  townMesh.castShadow = true;
  townMesh.receiveShadow = true;
  group.add(townMesh);

  const windowMesh = new Mesh(merge(lit), new MeshBasicMaterial({ vertexColors: true }));
  group.add(windowMesh);

  const lightMesh = new InstancedMesh(
    new SphereGeometry(0.34, 6, 6),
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
    paint(new CylinderGeometry(0.78, 0.95, 1.15, 8).translate(0, 0.58, 0), SNOW),
    paint(new CylinderGeometry(0.55, 0.68, 0.9, 8).translate(0, 1.45, 0), SNOW),
    paint(new CylinderGeometry(0.38, 0.44, 0.62, 8).translate(0, 2.15, 0), SNOW),
    paint(new ConeGeometry(0.12, 0.55, 6).rotateZ(-Math.PI / 2).translate(0.52, 2.12, 0), 0xe07020),
    paint(new BoxGeometry(0.62, 0.28, 0.62).translate(0, 2.5, 0), 0x1c1c1c),
    paint(new BoxGeometry(0.72, 0.12, 0.72).translate(0, 2.64, 0), 0x222222),
    paint(new BoxGeometry(0.12, 0.12, 0.12).translate(0.16, 2.22, 0.32), 0x111111),
    paint(new BoxGeometry(0.12, 0.12, 0.12).translate(-0.16, 2.22, 0.32), 0x111111),
    paint(new BoxGeometry(0.9, 0.16, 0.18).translate(0, 1.72, 0.12), 0xb03030),
    paint(new BoxGeometry(0.16, 0.16, 0.16).translate(0, 1.42, 0.58), 0x111111),
    paint(new BoxGeometry(0.16, 0.16, 0.16).translate(0, 1.12, 0.7), 0x111111),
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
    box(0.16, 1.45, 0.16, -0.85, 0.72, 0, FENCE),
    box(0.16, 1.45, 0.16, 0, 0.72, 0, FENCE),
    box(0.16, 1.45, 0.16, 0.85, 0.72, 0, FENCE),
    box(2.05, 0.14, 0.1, 0, 0.78, 0, FENCE),
    box(2.05, 0.14, 0.1, 0, 1.22, 0, FENCE),
    box(0.22, 0.12, 0.22, -0.85, 1.5, 0, SNOW),
    box(0.22, 0.12, 0.22, 0, 1.5, 0, SNOW),
    box(0.22, 0.12, 0.22, 0.85, 1.5, 0, SNOW),
    box(2.1, 0.1, 0.16, 0, 1.32, 0, SNOW),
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
