import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  Scene,
} from "three";
import type { CarState } from "./car";

function mat(hex: number, extra?: { emissive?: number }) {
  const m = new MeshLambertMaterial({ color: hex });
  if (extra?.emissive) m.emissive = new Color(extra.emissive);
  return m;
}

export function createCarView(scene: Scene) {
  const root = new Group();
  const body = new Group();
  root.add(body);

  const cabin = new Mesh(new BoxGeometry(2.15, 1.55, 2.4), mat(0xc0392b));
  cabin.position.set(0, 1.45, 0.2);
  cabin.castShadow = true;
  const cargo = new Mesh(new BoxGeometry(2.35, 2.05, 3.1), mat(0xa93226));
  cargo.position.set(0, 1.85, -1.45);
  cargo.castShadow = true;
  const nose = new Mesh(new BoxGeometry(2.2, 0.35, 1.1), mat(0x1f242b));
  nose.position.set(0, 0.72, 1.15);
  const bumper = new Mesh(new BoxGeometry(2.25, 0.28, 0.28), mat(0xd5dee8));
  bumper.position.set(0, 0.55, 1.65);
  const window = new Mesh(new BoxGeometry(1.85, 0.72, 0.08), mat(0x9fd7ff, { emissive: 0x1a3344 }));
  window.position.set(0, 1.85, 1.38);
  const lightL = new Mesh(new BoxGeometry(0.28, 0.18, 0.08), new MeshLambertMaterial({
    color: 0xfff4c8,
    emissive: new Color(0xffe08a),
  }));
  const lightR = lightL.clone();
  lightL.position.set(-0.75, 0.85, 1.68);
  lightR.position.set(0.75, 0.85, 1.68);
  const stripe = new Mesh(new BoxGeometry(2.36, 0.18, 3.12), mat(0xf4e6c3));
  stripe.position.set(0, 2.5, -1.45);
  const tailL = new Mesh(new BoxGeometry(0.28, 0.16, 0.06), new MeshLambertMaterial({
    color: 0xff6655,
    emissive: new Color(0x661010),
  }));
  const tailR = tailL.clone();
  tailL.position.set(-0.8, 1.15, -3.02);
  tailR.position.set(0.8, 1.15, -3.02);

  body.add(cabin, cargo, nose, bumper, window, lightL, lightR, stripe, tailL, tailR);

  const wheels: Mesh[] = [];
  const wheelGeo = new CylinderGeometry(0.42, 0.42, 0.32, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = mat(0x1a1a1a);
  const hubs = [
    [-1.05, 0.42, 0.95],
    [1.05, 0.42, 0.95],
    [-1.05, 0.42, -1.55],
    [1.05, 0.42, -1.55],
  ] as const;
  for (const [x, y, z] of hubs) {
    const wheel = new Mesh(wheelGeo, wheelMat);
    wheel.position.set(x, y, z);
    wheel.castShadow = true;
    root.add(wheel);
    wheels.push(wheel);
  }

  scene.add(root);

  return {
    root,
    sync(car: CarState) {
      root.position.set(car.x, car.bounce * 0.12, car.z);
      root.rotation.y = car.heading + Math.sin(car.wheel * 22) * car.shake * 0.18;
      body.rotation.z = car.roll + Math.sin(car.wheel * 10) * car.shake * 0.1;
      body.rotation.x = Math.sin(car.wheel * 14) * car.shake * 0.12;
      body.position.y = Math.abs(car.bounce) * 0.05;
      for (const w of wheels) w.rotation.x = car.wheel;
    },
    dispose() {
      scene.remove(root);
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
