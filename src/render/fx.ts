import {
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  Scene,
  Vector3,
  type Camera,
} from "three";
import { townExtent } from "../core/config";
import type { CarState } from "../vehicle/car";

function makeSoftTexture(color: string, size = 32): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grd.addColorStop(0, color);
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

type Puff = { x: number; y: number; z: number; s: number; life: number; ch: number };

export function createFx(scene: Scene, chimneys: { x: number; y: number; z: number }[]) {
  const snowTex = makeSoftTexture("rgba(255,255,255,0.9)");
  const smokeTex = makeSoftTexture("rgba(220,226,235,0.7)");
  const dummy = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3();

  const FLAKES = 280;
  const flakeMat = new MeshBasicMaterial({ map: snowTex, transparent: true, depthWrite: false });
  const snow = new InstancedMesh(new PlaneGeometry(0.28, 0.28), flakeMat, FLAKES);
  const flakePos: { x: number; y: number; z: number; sc: number; v: number }[] = [];
  const e = townExtent() * 0.7;
  for (let i = 0; i < FLAKES; i++) {
    flakePos.push({
      x: (Math.random() - 0.5) * e * 2,
      y: Math.random() * 28,
      z: (Math.random() - 0.5) * e * 2,
      sc: 0.5 + Math.random() * 0.8,
      v: 1.4 + Math.random() * 1.8,
    });
  }
  scene.add(snow);

  const puffsPer = 2;
  const SMOKE = Math.max(1, chimneys.length * puffsPer);
  const smokeMat = new MeshBasicMaterial({
    map: smokeTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const smoke = new InstancedMesh(new PlaneGeometry(1, 1), smokeMat, SMOKE);
  const puffs: Puff[] = [];
  for (let i = 0; i < SMOKE; i++) {
    const ch = i % Math.max(1, chimneys.length);
    const src = chimneys[ch] ?? { x: 0, y: 8, z: 0 };
    puffs.push({
      x: src.x,
      y: src.y + (i % puffsPer) * 1.1,
      z: src.z,
      s: 0.7,
      life: (i % puffsPer) / puffsPer,
      ch,
    });
  }
  scene.add(smoke);

  const TRACKS = 80;
  const trackMesh = new InstancedMesh(
    new PlaneGeometry(0.32, 0.7),
    new MeshBasicMaterial({ color: 0x9aa8b8, transparent: true, opacity: 0.35, depthWrite: false }),
    TRACKS,
  );
  trackMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const trackQ = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  let trackI = 0;
  let trackAcc = 0;
  scene.add(trackMesh);

  const SPRAY = 16;
  const sprayMesh = new InstancedMesh(
    new PlaneGeometry(0.4, 0.4),
    new MeshBasicMaterial({ map: snowTex, transparent: true, depthWrite: false, opacity: 0.45 }),
    SPRAY,
  );
  scene.add(sprayMesh);

  return {
    update(dt: number, car: CarState | null, camera: Camera) {
      const billboard = camera.quaternion;
      for (let i = 0; i < flakePos.length; i++) {
        const f = flakePos[i]!;
        f.y -= f.v * dt;
        f.x += Math.sin(f.y * 0.4 + i) * 0.35 * dt;
        if (f.y < 0) {
          f.y = 22 + Math.random() * 8;
          f.x = camera.position.x + (Math.random() - 0.5) * 70;
          f.z = camera.position.z + (Math.random() - 0.5) * 70;
        }
        dummy.compose(p.set(f.x, f.y, f.z), billboard, s.set(f.sc, f.sc, f.sc));
        snow.setMatrixAt(i, dummy);
      }
      snow.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < puffs.length; i++) {
        const puff = puffs[i]!;
        const src = chimneys[puff.ch] ?? { x: 0, y: 8, z: 0 };
        puff.life += dt * 0.28;
        if (puff.life > 1) {
          puff.life = 0;
          puff.x = src.x;
          puff.y = src.y;
          puff.z = src.z;
        }
        puff.y = src.y + puff.life * 4.2;
        puff.x = src.x + Math.sin(puff.life * 6 + i) * 0.35;
        puff.s = 0.55 + puff.life * 1.5;
        dummy.compose(p.set(puff.x, puff.y, puff.z), billboard, s.set(puff.s, puff.s, puff.s));
        smoke.setMatrixAt(i, dummy);
      }
      smoke.instanceMatrix.needsUpdate = true;

      if (car && Math.abs(car.speed) > 3) {
        trackAcc += dt * Math.abs(car.speed);
        if (trackAcc > 0.35) {
          trackAcc = 0;
          const hx = Math.sin(car.heading);
          const hz = Math.cos(car.heading);
          dummy.compose(
            p.set(car.x - hx * 1.4, 0.04, car.z - hz * 1.4),
            q.setFromAxisAngle(new Vector3(0, 1, 0), car.heading).multiply(trackQ),
            s.set(1, 1, 1),
          );
          trackMesh.setMatrixAt(trackI % TRACKS, dummy);
          trackI += 1;
          trackMesh.instanceMatrix.needsUpdate = true;
        }
        for (let i = 0; i < SPRAY; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const hx = Math.sin(car.heading);
          const hz = Math.cos(car.heading);
          const px = -hz * side;
          const pz = hx * side;
          const t = (i / SPRAY + performance.now() * 0.001) % 1;
          dummy.compose(
            p.set(car.x - hx * 1.6 + px * 0.9, 0.2 + t * 0.8, car.z - hz * 1.6 + pz * 0.9),
            billboard,
            s.set(0.25 + t * 0.5, 0.25 + t * 0.5, 0.25 + t * 0.5),
          );
          sprayMesh.setMatrixAt(i, dummy);
        }
        sprayMesh.instanceMatrix.needsUpdate = true;
        sprayMesh.visible = true;
      } else {
        sprayMesh.visible = false;
      }
    },
    pulseLights(mesh: InstancedMesh, t: number) {
      const c = new Color();
      for (let i = 0; i < mesh.count; i++) {
        const blink = 0.65 + 0.35 * Math.sin(t * 4 + i * 0.7);
        const base = [0xff3b3b, 0x3bff6a, 0xffd24a, 0x7ab8ff][i % 4]!;
        c.setHex(base).multiplyScalar(blink);
        mesh.setColorAt(i, c);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      scene.remove(snow, smoke, trackMesh, sprayMesh);
      snow.geometry.dispose();
      smoke.geometry.dispose();
      trackMesh.geometry.dispose();
      sprayMesh.geometry.dispose();
      flakeMat.dispose();
      smokeMat.dispose();
      snowTex.dispose();
      smokeTex.dispose();
    },
  };
}
