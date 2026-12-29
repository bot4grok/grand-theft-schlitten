import {
  BoxGeometry,
  BufferAttribute,
  Color,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Scene,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BLOCK_SIZE, GRID_SIZE, STREET_WIDTH, blockCenter, townExtent } from "./generate";

const SNOW = 0xd5e2ee;
const LOT = 0xf2f7fb;

function withColor(geo: BufferGeometry, hex: number): BufferGeometry {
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

export function addPlaceholderTown(scene: Scene) {
  const extent = townExtent();
  const parts: BufferGeometry[] = [];

  const ground = new PlaneGeometry(extent, extent);
  ground.rotateX(-Math.PI / 2);
  parts.push(withColor(ground, SNOW));

  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const { x, z } = blockCenter(col, row);
      const lot = new BoxGeometry(BLOCK_SIZE, 0.35, BLOCK_SIZE);
      lot.translate(x, 0.175, z);
      parts.push(withColor(lot, LOT));
    }
  }

  const curbW = extent;
  const curb = STREET_WIDTH * 0.18;
  const half = extent / 2 - curb / 2;
  for (const [x, z, w, d] of [
    [0, -half, curbW, curb],
    [0, half, curbW, curb],
    [-half, 0, curb, curbW],
    [half, 0, curb, curbW],
  ] as const) {
    const edge = new BoxGeometry(w, 0.5, d);
    edge.translate(x, 0.25, z);
    parts.push(withColor(edge, 0xc5d4e4));
  }

  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("failed to merge placeholder town");

  const mesh = new Mesh(
    merged,
    new MeshLambertMaterial({ vertexColors: true }),
  );
  scene.add(mesh);
  return mesh;
}
