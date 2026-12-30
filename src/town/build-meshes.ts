import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshBasicMaterial,
  DoubleSide,
  PlaneGeometry,
  Quaternion,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import type { KenneyKit, MeasuredMesh } from "../assets/kenney";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BLOCK_SIZE, GRID_SIZE, townExtent } from "../core/config";
import type { Obstacle } from "./collision";
import { blockOrigin, type House, type Town } from "./generate";

const SNOW = 0xf3f7fc;
const STREET = 0xc9d6e6;
const CURB = 0xeef4fa;
const TREE = 0x2d6b42;
const TREE_SNOW = 0xf4f8fc;
const TRUNK = 0x6a4028;
const FENCE = 0x8a5a3a;
const LAMP = 0x2a2f38;
const WREATH = 0x1f6b3a;
const BOW = 0xc62828;

export type CabinMetrics = {
  w: number;
  d: number;
  cx: number;
  cz: number;
  alongZ: boolean;
  span: number;
  ridge: number;
  peak: number;
};

export function cabinMetrics(house: House): CabinMetrics {
  const w = house.aabb.maxX - house.aabb.minX;
  const d = house.aabb.maxZ - house.aabb.minZ;
  const alongZ = house.facing === 0 || house.facing === 2;
  const span = alongZ ? w : d;
  const ridge = alongZ ? d : w;
  return {
    w,
    d,
    cx: (house.aabb.minX + house.aabb.maxX) / 2,
    cz: (house.aabb.minZ + house.aabb.maxZ) / 2,
    alongZ,
    span,
    ridge,
    peak: Math.max(1.85, span * 0.28),
  };
}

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

/** After yaw, +pitch raises the +Z local edge. Along-Z roofs need the opposite sign so the ridge stays the peak. */
export function roofPitchX(alongZ: boolean, side: 1 | -1, pitch: number): number {
  return (alongZ ? -side : side) * pitch;
}

export function roofSlopeSamples(house: House): { innerY: number; outerY: number }[] {
  const { height } = house;
  const m = cabinMetrics(house);
  const { cx, cz, alongZ, ridge, peak } = m;
  const overhang = 0.22;
  const spanHalf = m.span / 2;
  const run = spanHalf + overhang;
  const pitch = Math.atan2(peak, run);
  const slopeLen = Math.hypot(run, peak);
  const yaw = alongZ ? -Math.PI / 2 : 0;
  const midY = height + peak / 2;
  const samples: { innerY: number; outerY: number }[] = [];
  for (const side of [-1, 1] as const) {
    const pitchX = roofPitchX(alongZ, side, pitch);
    const geo = alongZ
      ? roofPlane(ridge + overhang * 2, slopeLen, 0.14, cx + side * (run / 2), midY, cz, pitchX, yaw, 0)
      : roofPlane(ridge + overhang * 2, slopeLen, 0.14, cx, midY, cz + side * (run / 2), pitchX, yaw, 0);
    const pos = geo.attributes.position!;
    const dist: number[] = [];
    const ys: number[] = [];
    let minD = Infinity;
    let maxD = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const d = alongZ ? Math.abs(pos.getX(i) - cx) : Math.abs(pos.getZ(i) - cz);
      dist.push(d);
      ys.push(pos.getY(i));
      minD = Math.min(minD, d);
      maxD = Math.max(maxD, d);
    }
    const innerCut = minD + (maxD - minD) * 0.22;
    const outerCut = maxD - (maxD - minD) * 0.22;
    let innerSum = 0;
    let innerN = 0;
    let outerSum = 0;
    let outerN = 0;
    for (let i = 0; i < dist.length; i++) {
      if (dist[i]! <= innerCut) {
        innerSum += ys[i]!;
        innerN += 1;
      }
      if (dist[i]! >= outerCut) {
        outerSum += ys[i]!;
        outerN += 1;
      }
    }
    samples.push({ innerY: innerSum / Math.max(1, innerN), outerY: outerSum / Math.max(1, outerN) });
    geo.dispose();
  }
  return samples;
}

function roofPlane(
  ridgeLen: number,
  slopeLen: number,
  thick: number,
  x: number,
  y: number,
  z: number,
  pitchX: number,
  yaw: number,
  hex: number,
): BufferGeometry {
  const g = new BoxGeometry(ridgeLen, thick, slopeLen);
  g.rotateX(pitchX);
  if (yaw) g.rotateY(yaw);
  g.translate(x, y, z);
  return paint(g, hex);
}

function gableFace(
  span: number,
  peak: number,
  wallH: number,
  x: number,
  z: number,
  alongZ: boolean,
  normalSign: number,
  hex: number,
): BufferGeometry {
  const hw = span / 2;
  const ay = wallH;
  const by = wallH;
  const cy = wallH + peak;
  let ax: number;
  let az: number;
  let bx: number;
  let bz: number;
  let cx: number;
  let cz: number;
  if (alongZ) {
    ax = x - hw;
    az = z;
    bx = x + hw;
    bz = z;
    cx = x;
    cz = z;
  } else {
    ax = x;
    az = z - hw;
    bx = x;
    bz = z + hw;
    cx = x;
    cz = z;
  }
  const pos = normalSign > 0
    ? [ax, ay, az, bx, by, bz, cx, cy, cz]
    : [bx, by, bz, ax, ay, az, cx, cy, cz];
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 0.5, 1]), 2));
  g.setIndex([0, 1, 2]);
  g.computeVertexNormals();
  return paint(g, hex);
}

type LightBulb = { x: number; y: number; z: number; c: number };
type LightString = { x: number; y: number; z: number; yaw: number };

function houseParts(
  house: House,
  lit: BufferGeometry[],
  lights: LightBulb[],
  strings: LightString[],
): BufferGeometry[] {
  const { height, color, roof, facing } = house;
  const m = cabinMetrics(house);
  const { w, d, cx, cz, alongZ, span, ridge, peak } = m;
  const parts: BufferGeometry[] = [];
  parts.push(box(w, height, d, cx, height / 2, cz, color));

  const overhang = 0.22;
  const snowOver = 0.3;
  const spanHalf = span / 2;
  const run = spanHalf + overhang;
  const snowRun = spanHalf + snowOver;
  const pitch = Math.atan2(peak, run);
  const snowPitch = Math.atan2(peak, snowRun);
  const slopeLen = Math.hypot(run, peak);
  const snowLen = Math.hypot(snowRun, peak);
  const yaw = alongZ ? -Math.PI / 2 : 0;
  const midY = height + peak / 2;

  for (const side of [-1, 1] as const) {
    const pitchX = roofPitchX(alongZ, side, pitch);
    const snowPitchX = roofPitchX(alongZ, side, snowPitch);
    if (alongZ) {
      parts.push(roofPlane(ridge + overhang * 2, slopeLen, 0.14, cx + side * run / 2, midY, cz, pitchX, yaw, roof));
      parts.push(roofPlane(
        ridge + snowOver * 2,
        snowLen,
        0.1,
        cx + side * snowRun / 2,
        midY + 0.09,
        cz,
        snowPitchX,
        yaw,
        SNOW,
      ));
    } else {
      parts.push(roofPlane(ridge + overhang * 2, slopeLen, 0.14, cx, midY, cz + side * run / 2, pitchX, yaw, roof));
      parts.push(roofPlane(
        ridge + snowOver * 2,
        snowLen,
        0.1,
        cx,
        midY + 0.09,
        cz + side * snowRun / 2,
        snowPitchX,
        yaw,
        SNOW,
      ));
    }
  }

  if (alongZ) {
    parts.push(gableFace(span, peak, height, cx, cz - d / 2, true, -1, color));
    parts.push(gableFace(span, peak, height, cx, cz + d / 2, true, 1, color));
    parts.push(box(0.38, 0.2, ridge + snowOver * 2, cx, height + peak + 0.06, cz, SNOW));
  } else {
    parts.push(gableFace(span, peak, height, cx - w / 2, cz, false, -1, color));
    parts.push(gableFace(span, peak, height, cx + w / 2, cz, false, 1, color));
    parts.push(box(ridge + snowOver * 2, 0.2, 0.38, cx, height + peak + 0.06, cz, SNOW));
  }

  const chimH = 1.55;
  parts.push(box(0.55, chimH, 0.55, house.chimney.x, height + peak * 0.42 + chimH / 2, house.chimney.z, 0x6a5048));
  parts.push(box(0.72, 0.16, 0.72, house.chimney.x, height + peak * 0.42 + chimH + 0.06, house.chimney.z, 0x3b332e));
  parts.push(box(0.8, 0.1, 0.8, house.chimney.x, height + peak * 0.42 + chimH + 0.16, house.chimney.z, SNOW));

  const doorW = 1.28;
  const doorH = 2.18;
  const door = offset(cx, cz, facing, w, d, 0.06);
  parts.push(box(
    facing === 1 || facing === 3 ? 0.16 : doorW,
    doorH,
    facing === 1 || facing === 3 ? doorW : 0.16,
    door.x,
    doorH / 2,
    door.z,
    0x3a241c,
  ));
  parts.push(...wreathAt(door.x, 1.58, door.z, facing));

  const fw = facing === 1 || facing === 3 ? d : w;
  const win = 1.05;
  const winY = 2.42;
  for (const side of [-1, 1]) {
    const pane = offset(cx, cz, facing, w, d, 0.08, side * fw * 0.28);
    const along = facing === 1 || facing === 3;
    lit.push(box(along ? 0.1 : win, win, along ? win : 0.1, pane.x, winY, pane.z, 0xffe4b0));
    parts.push(box(along ? 0.12 : 0.07, win, along ? 0.07 : 0.12, pane.x, winY, pane.z, 0x4a3024));
    parts.push(box(along ? 0.12 : win, 0.07, along ? win : 0.12, pane.x, winY, pane.z, 0x4a3024));
  }

  const cols = [0xff3b3b, 0x3bff6a, 0xffd24a, 0x7ab8ff];
  const eaveY = height + 0.08;
  const placeEave = (
    alongRidge: (t: number) => { x: number; z: number },
    yawStr: number,
    count: number,
    withStrings: boolean,
  ) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5;
      const p = alongRidge(t);
      lights.push({ x: p.x, y: eaveY - 0.12, z: p.z, c: cols[i % cols.length]! });
    }
    if (!withStrings) return;
    const nStr = Math.max(2, Math.round(fw / 1.15));
    for (let i = 0; i < nStr; i++) {
      const t = nStr === 1 ? 0 : i / (nStr - 1) - 0.5;
      const p = alongRidge(t);
      strings.push({ x: p.x, y: eaveY - 0.02, z: p.z, yaw: yawStr });
    }
  };

  const fascia = (t: number) => offset(cx, cz, facing, w, d, 0.1, t * fw * 0.9);
  placeEave(fascia, facing * (Math.PI / 2), 9, true);

  for (const side of [-1, 1] as const) {
    const eaveAlong = (t: number) => {
      const u = t * ridge * 0.88;
      if (alongZ) return { x: cx + side * (spanHalf + 0.06), z: cz + u };
      return { x: cx + u, z: cz + side * (spanHalf + 0.06) };
    };
    const eaveYaw = alongZ ? 0 : Math.PI / 2;
    placeEave(eaveAlong, eaveYaw, 7, false);
  }

  return parts;
}

function wreathAt(x: number, y: number, z: number, facing: number): BufferGeometry[] {
  const torus = new TorusGeometry(0.34, 0.08, 6, 12);
  if (facing === 1) torus.rotateY(Math.PI / 2);
  else if (facing === 3) torus.rotateY(-Math.PI / 2);
  else if (facing === 0) torus.rotateY(Math.PI);
  const out = offset(x, z, facing, 0, 0, 0.12);
  torus.translate(out.x, y, out.z);
  return [
    paint(torus, WREATH),
    box(0.24, 0.16, 0.12, out.x, y + 0.34, out.z, BOW),
  ];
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
  const ground = new PlaneGeometry(e + 90, e + 90, 1, 1);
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
  const ring = half + 18;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = ring + (i % 4) * 8;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    parts.push(cone(13 + (i % 5) * 2.6, 8.5 + (i % 3) * 2.8, 6, x, 3.8, z, SNOW));
    treeAt(parts, x + Math.cos(a + 0.4) * 6, z + Math.sin(a + 0.4) * 6, 1.7 + (i % 3) * 0.3);
    treeAt(parts, x + Math.cos(a - 0.5) * 9, z + Math.sin(a - 0.5) * 9, 1.35 + (i % 2) * 0.25);
  }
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
    parts.push(cone(0.95 * scale, 1.5 * scale, 6, x, 7.15 * scale, z, TREE_SNOW));
    parts.push(cone(1.55 * scale, 0.85 * scale, 6, x, 4.95 * scale, z, TREE_SNOW));
    parts.push(cone(1.9 * scale, 0.7 * scale, 6, x, 3.15 * scale, z, TREE_SNOW));
  }
}

export function lampPositions(): { x: number; z: number }[] {
  const spots: { x: number; z: number }[] = [];
  const inset = 1.7;
  const corners = [
    [inset, inset],
    [BLOCK_SIZE - inset, inset],
    [inset, BLOCK_SIZE - inset],
    [BLOCK_SIZE - inset, BLOCK_SIZE - inset],
  ] as const;
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const o = blockOrigin(col, row);
      for (const [lx, lz] of corners) spots.push({ x: o.x + lx, z: o.z + lz });
    }
  }
  return spots;
}

function treesAndLamps(
  town: Town,
  lit: BufferGeometry[],
  lights: LightBulb[],
  skipYardTrees = false,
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
      if (!skipYardTrees) {
        for (let i = 0; i < n; i++) {
          const x = o.x + 3 + rng(k++) * (BLOCK_SIZE - 6);
          const z = o.z + 3 + rng(k++) * (BLOCK_SIZE - 6);
          treeAt(parts, x, z, 1.15 + rng(k++) * 0.35);
        }
      }
      if (!skipYardTrees) {
        treeAt(parts, o.x + BLOCK_SIZE / 2, o.z + 2.55, 1.45);
        treeAt(parts, o.x + BLOCK_SIZE / 2, o.z + BLOCK_SIZE - 2.55, 1.45);
        treeAt(parts, o.x + 2.55, o.z + BLOCK_SIZE / 2, 1.45);
        treeAt(parts, o.x + BLOCK_SIZE - 2.55, o.z + BLOCK_SIZE / 2, 1.45);
      }
    }
  }
  for (const lamp of lampPositions()) {
    parts.push(cyl(0.12, 0.18, 4.8, lamp.x, 2.4, lamp.z, LAMP));
    parts.push(box(0.7, 0.22, 0.7, lamp.x, 4.95, lamp.z, 0x1c2026));
    lit.push(box(0.52, 0.32, 0.52, lamp.x, 4.78, lamp.z, 0xffe6a8));
  }
  const px = town.plaza.x;
  const pz = town.plaza.z;
  if (!skipYardTrees) {
    const cols = [0xff3b3b, 0x3bff6a, 0xffd24a, 0x7ab8ff, 0xff8ad4];
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const ring = 1.2 + (i % 3) * 0.7;
      const y = 2.8 + (i % 6) * 0.85;
      lights.push({
        x: px + Math.cos(ang) * ring,
        y,
        z: pz + Math.sin(ang) * ring,
        c: cols[i % cols.length]!,
      });
    }
    treeAt(parts, px, pz, 2.4);
    lit.push(box(0.55, 0.55, 0.55, px, 8.6, pz, 0xfff4c2));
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

export function addTownView(scene: Scene, town: Town, kit?: KenneyKit): TownView {
  const group = new Group();
  const staticParts: BufferGeometry[] = [...groundParts()];
  const lit: BufferGeometry[] = [];
  const bulbs: LightBulb[] = [];
  const strings: LightString[] = [];
  const chimneys: { x: number; y: number; z: number }[] = [];

  for (const house of town.houses) {
    staticParts.push(...houseParts(house, lit, bulbs, strings));
    const m = cabinMetrics(house);
    if (house.id % 3 === 0) {
      chimneys.push({
        x: house.chimney.x,
        y: house.height + m.peak * 0.42 + 1.75,
        z: house.chimney.z,
      });
    }
  }
  staticParts.push(...treesAndLamps(town, lit, bulbs, Boolean(kit)));
  if (kit) placeKenneyTrees(group, town, kit);

  const townMesh = new Mesh(
    merge(staticParts),
    new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
  );
  townMesh.castShadow = true;
  townMesh.receiveShadow = true;
  group.add(townMesh);

  const windowMesh = new Mesh(merge(lit), new MeshBasicMaterial({ vertexColors: true }));
  group.add(windowMesh);

  const lightMesh = new InstancedMesh(
    new SphereGeometry(0.16, 6, 6),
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

  if (kit) placeKenneyLightStrings(group, kit, strings);

  const snowmenObs = town.obstacles.filter((o) => o.kind === "snowman");
  const fenceObs = town.obstacles.filter((o) => o.kind === "fence");
  const snowmen = kit ? makeKenneySnowmen(snowmenObs, kit.snowman) : makeSnowmen(snowmenObs);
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
        if (obj.userData.kit) return;
        const mesh = obj as Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      });
    },
  };
}

function instanceOf(model: MeasuredMesh, count: number): InstancedMesh {
  const mesh = new InstancedMesh(model.geometry, model.material, Math.max(1, count));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.kit = true;
  return mesh;
}

function placeKenneyLightStrings(group: Group, kit: KenneyKit, strings: LightString[]) {
  if (strings.length === 0) return;
  const mesh = instanceOf(kit.lights, strings.length);
  mesh.castShadow = false;
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3(1.05, 1.05, 1.05);
  const m = new Matrix4();
  strings.forEach((str, i) => {
    p.set(str.x, str.y, str.z);
    q.setFromAxisAngle(new Vector3(0, 1, 0), str.yaw);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
}

function placeKenneyTrees(group: Group, town: Town, kit: KenneyKit) {
  const spots: { x: number; z: number; scale: number; kind: number }[] = [];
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
        spots.push({
          x: o.x + 3 + rng(k++) * (BLOCK_SIZE - 6),
          z: o.z + 3 + rng(k++) * (BLOCK_SIZE - 6),
          scale: 2.4 + rng(k++) * 0.9,
          kind: Math.floor(rng(k++) * kit.trees.length),
        });
      }
      spots.push({ x: o.x + BLOCK_SIZE / 2, z: o.z + 2.55, scale: 2.8, kind: 0 });
      spots.push({ x: o.x + BLOCK_SIZE / 2, z: o.z + BLOCK_SIZE - 2.55, scale: 2.8, kind: 1 });
      spots.push({ x: o.x + 2.55, z: o.z + BLOCK_SIZE / 2, scale: 2.8, kind: 2 % kit.trees.length });
      spots.push({ x: o.x + BLOCK_SIZE - 2.55, z: o.z + BLOCK_SIZE / 2, scale: 2.8, kind: 0 });
    }
  }
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3();
  const m = new Matrix4();
  kit.trees.forEach((model, kind) => {
    const list = spots.filter((sp) => sp.kind === kind);
    if (list.length === 0) return;
    const mesh = instanceOf(model, list.length);
    list.forEach((sp, i) => {
      p.set(sp.x, 0, sp.z);
      q.setFromAxisAngle(new Vector3(0, 1, 0), sp.x * 0.2);
      s.set(sp.scale, sp.scale, sp.scale);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  });
  const dec = instanceOf(kit.decoratedTree, 1);
  const plazaScale = 4.6 / Math.max(0.4, kit.decoratedTree.size.y);
  p.set(town.plaza.x, 0, town.plaza.z);
  q.identity();
  s.set(plazaScale, plazaScale, plazaScale);
  m.compose(p, q, s);
  dec.setMatrixAt(0, m);
  dec.instanceMatrix.needsUpdate = true;
  group.add(dec);
}

function makeKenneySnowmen(list: Obstacle[], model: MeasuredMesh): InstancedMesh {
  const mesh = instanceOf(model, list.length);
  const m = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3();
  const sc = 1.55 / Math.max(0.4, model.size.y);
  list.forEach((o, i) => {
    p.set((o.aabb.minX + o.aabb.maxX) / 2, 0, (o.aabb.minZ + o.aabb.maxZ) / 2);
    q.setFromAxisAngle(new Vector3(0, 1, 0), i * 0.7);
    s.set(sc, sc, sc);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.userData.snowScale = sc;
  return mesh;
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
    box(0.14, 1.25, 0.14, -0.7, 0.62, 0, FENCE),
    box(0.14, 1.25, 0.14, 0, 0.62, 0, FENCE),
    box(0.14, 1.25, 0.14, 0.7, 0.62, 0, FENCE),
    box(1.7, 0.12, 0.08, 0, 0.7, 0, FENCE),
    box(1.7, 0.12, 0.08, 0, 1.08, 0, FENCE),
    box(0.18, 0.1, 0.18, -0.7, 1.3, 0, SNOW),
    box(0.18, 0.1, 0.18, 0, 1.3, 0, SNOW),
    box(0.18, 0.1, 0.18, 0.7, 1.3, 0, SNOW),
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
  const sc = typeof mesh.userData.snowScale === "number" ? mesh.userData.snowScale : 1;
  m.compose(new Vector3(x, sink, z), q, new Vector3(sc, sc, sc));
  mesh.setMatrixAt(index, m);
  mesh.instanceMatrix.needsUpdate = true;
}
