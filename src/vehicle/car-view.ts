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
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

function proceduralVan(body: Group) {
  const red = lambert(0xc0392b, { emissive: 0x3a0c0c });
  const darkRed = lambert(0x8e1e18, { emissive: 0x280808 });
  const cream = lambert(0xf3e4c4);
  const chrome = lambert(0xd9e2ea);
  const black = lambert(0x1a1d22);
  const glass = basic(0xb8e7ff);
  const head = basic(0xfff1b0);
  const tail = basic(0xff5a48);
  box(2.28, 1.05, 2.55, 0, 1.05, 0.55, red, body);
  box(2.42, 1.85, 3.05, 0, 1.55, -1.55, darkRed, body);
  box(2.32, 0.22, 2.55, 0, 1.62, 0.55, cream, body);
  box(2.05, 0.82, 0.08, 0, 1.95, 1.82, glass, body, false);
  box(0.08, 0.62, 1.15, -1.16, 1.78, 0.7, glass, body, false);
  box(2.2, 0.32, 0.95, 0, 0.72, 1.55, black, body);
  box(2.32, 0.26, 0.28, 0, 0.52, 1.95, chrome, body);
  box(0.38, 0.24, 0.12, -0.78, 0.88, 1.98, head, body, false);
  box(0.38, 0.24, 0.12, 0.78, 0.88, 1.98, head, body, false);
  box(0.36, 0.2, 0.1, -0.85, 1.15, -3.12, tail, body, false);
  box(0.36, 0.2, 0.1, 0.85, 1.15, -3.12, tail, body, false);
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
    van.traverse((obj) => {
      const mesh = obj as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    const wheelNodes: Mesh[] = [];
    van.traverse((obj) => {
      if (obj.name.toLowerCase().includes("wheel") && (obj as Mesh).isMesh) wheelNodes.push(obj as Mesh);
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
    kit.presents.forEach((src, i) => {
      const gift = src.clone(true);
      gift.scale.setScalar(0.42);
      gift.position.set((i - 0.5) * 0.28, 1.22, -0.22 - i * 0.2);
      gift.rotation.y = i * 0.4;
      van.add(gift);
    });
    van.scale.setScalar(2.05);
    body.add(van);
  } else {
    const tire = proceduralVan(body);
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
