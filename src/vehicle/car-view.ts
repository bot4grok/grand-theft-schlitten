import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Scene,
} from "three";
import type { KenneyKit } from "../assets/kenney";
import type { CarState } from "./car";

function lambert(hex: number, extra?: { emissive?: number }) {
  const m = new MeshLambertMaterial({ color: hex });
  if (extra?.emissive) m.emissive = new Color(extra.emissive);
  return m;
}

function basic(hex: number) {
  return new MeshBasicMaterial({ color: hex });
}

function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: MeshLambertMaterial | MeshBasicMaterial,
  parent: Group,
  shadow = true,
) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function addRoofGifts(parent: Group, y: number, z0: number) {
  const wraps = [lambert(0xdc2f3c, { emissive: 0x2a0808 }), lambert(0xf4f7fb, { emissive: 0x222428 })];
  const ribbon = lambert(0xf2d24a, { emissive: 0x3a2a08 });
  for (const i of [0, 1]) {
    const gift = new Group();
    gift.position.set((i - 0.5) * 0.52, y, z0 - i * 0.3);
    gift.rotation.y = 0.28 + i * 0.6;
    const wrap = wraps[i]!;
    box(0.42, 0.32, 0.42, 0, 0.16, 0, wrap, gift, true);
    box(0.48, 0.08, 0.1, 0, 0.18, 0, ribbon, gift, false);
    box(0.1, 0.08, 0.48, 0, 0.18, 0, ribbon, gift, false);
    box(0.16, 0.1, 0.16, 0, 0.36, 0, ribbon, gift, false);
    parent.add(gift);
  }
}

function proceduralVan(body: Group) {
  const red = lambert(0xd42b2b, { emissive: 0x3a0c0c });
  const darkRed = lambert(0xa81f1c, { emissive: 0x280808 });
  const cream = lambert(0xf3e4c4);
  const chrome = lambert(0xd9e2ea);
  const black = lambert(0x1a1d22);
  const glass = basic(0x8ec8e8);
  const head = basic(0xfff1b0);
  const tail = basic(0xff5a48);
  box(2.28, 1.05, 2.55, 0, 1.05, 0.55, red, body);
  box(2.36, 1.72, 2.95, 0, 1.52, -1.52, darkRed, body);
  box(2.2, 0.08, 2.8, 0, 2.42, -1.52, cream, body);
  box(2.05, 0.82, 0.08, 0, 1.95, 1.82, glass, body, false);
  box(0.08, 0.62, 1.15, -1.16, 1.78, 0.7, glass, body, false);
  box(2.2, 0.32, 0.95, 0, 0.72, 1.55, black, body);
  box(2.32, 0.26, 0.28, 0, 0.52, 1.95, chrome, body);
  box(0.38, 0.24, 0.12, -0.78, 0.88, 1.98, head, body, false);
  box(0.38, 0.24, 0.12, 0.78, 0.88, 1.98, head, body, false);
  box(1.05, 1.05, 0.06, 0, 1.45, -3.02, lambert(0x8e1a18), body, false);
  box(0.36, 0.2, 0.08, -0.72, 1.22, -3.05, tail, body, false);
  box(0.36, 0.2, 0.08, 0.72, 1.22, -3.05, tail, body, false);
  const tire = new CylinderGeometry(0.52, 0.52, 0.38, 12);
  tire.rotateZ(Math.PI / 2);
  return tire;
}

export function createCarView(scene: Scene, kit?: KenneyKit) {
  const root = new Group();
  const body = new Group();
  root.add(body);
  type Wheel = { holder: Group; mesh: Mesh; front: boolean };
  const wheels: Wheel[] = [];
  const kitOwned = Boolean(kit);

  if (kit) {
    const van = kit.delivery.clone(true);
    const wheelNodes: Mesh[] = [];
    van.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      const name = mesh.name.toLowerCase();
      if (name.includes("wheel")) {
        wheelNodes.push(mesh);
        return;
      }
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      const painted = lambert(name === "door" ? 0xa81f1c : 0xd42b2b, { emissive: 0x2a0a0a });
      painted.polygonOffset = true;
      painted.polygonOffsetFactor = name === "door" ? -2 : 1;
      painted.polygonOffsetUnits = 1;
      mesh.material = painted;
    });
    for (const mesh of wheelNodes) {
      const holder = new Group();
      holder.position.copy(mesh.position);
      mesh.position.set(0, 0, 0);
      mesh.parent?.remove(mesh);
      holder.add(mesh);
      van.add(holder);
      wheels.push({ holder, mesh, front: mesh.name.toLowerCase().includes("front") });
    }
    addRoofGifts(van, 1.66, -0.2);
    const tail = basic(0xff5a48);
    box(0.28, 0.16, 0.05, -0.42, 0.85, -1.66, tail, van, false);
    box(0.28, 0.16, 0.05, 0.42, 0.85, -1.66, tail, van, false);
    van.scale.setScalar(2.05);
    body.add(van);
  } else {
    const tire = proceduralVan(body);
    addRoofGifts(body, 2.48, -1.35);
    const tireMat = lambert(0x141414);
    const hubMat = lambert(0xc5cdd4);
    const hubGeo = new CylinderGeometry(0.22, 0.22, 0.4, 8);
    hubGeo.rotateZ(Math.PI / 2);
    const hubs = [
      { x: -1.18, y: 0.52, z: 0.95, front: true },
      { x: 1.18, y: 0.52, z: 0.95, front: true },
      { x: -1.18, y: 0.52, z: -1.85, front: false },
      { x: 1.18, y: 0.52, z: -1.85, front: false },
    ];
    for (const h of hubs) {
      const holder = new Group();
      holder.position.set(h.x, h.y, h.z);
      const mesh = new Mesh(tire, tireMat);
      mesh.castShadow = true;
      holder.add(mesh, new Mesh(hubGeo, hubMat));
      root.add(holder);
      wheels.push({ holder, mesh, front: h.front });
    }
  }

  scene.add(root);

  return {
    root,
    sync(car: CarState) {
      root.position.set(car.x, car.bounce * 0.1, car.z);
      root.rotation.y = car.heading + Math.sin(car.wheel * 9) * car.shake * 0.03;
      body.rotation.z = car.roll;
      body.rotation.x = car.bounce * 0.04;
      body.position.y = Math.abs(car.bounce) * 0.04;
      const steerYaw = car.steer * 0.42;
      for (const w of wheels) {
        w.holder.rotation.y = w.front ? steerYaw : 0;
        w.mesh.rotation.x = car.wheel;
      }
    },
    dispose() {
      scene.remove(root);
      if (kitOwned) return;
      root.traverse((obj) => {
        const mesh = obj as Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      });
    },
  };
}
