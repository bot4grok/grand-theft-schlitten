import {
  BoxGeometry,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  type Camera,
} from "three";
import { townExtent } from "../core/config";
import type { CarState } from "../vehicle/car";
import { burstOffsets, exhaustOffset, hatScarfOffsets, shatterOffsets } from "./burst";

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

type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  life: number;
  decay: number;
  gravity: number;
  kind: "puff" | "chunk" | "hat" | "scarf";
};

const PARTICLE_POOL = 64;
const EXHAUST = 5;

export function createFx(scene: Scene, chimneys: { x: number; y: number; z: number }[]) {
  const snowTex = makeSoftTexture("rgba(255,255,255,0.9)");
  const smokeTex = makeSoftTexture("rgba(220,226,235,0.7)");
  const puffTex = makeSoftTexture("rgba(255,255,255,0.95)");
  const dummy = new Matrix4();
  const q = new Quaternion();
  const p = new Vector3();
  const s = new Vector3();

  const FLAKES = 560;
  const flakeMat = new MeshBasicMaterial({
    map: snowTex,
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
  });
  const snow = new InstancedMesh(new PlaneGeometry(0.48, 0.48), flakeMat, FLAKES);
  snow.frustumCulled = false;
  const flakePos: { x: number; y: number; z: number; sc: number; v: number }[] = [];
  const e = townExtent() * 0.7;
  for (let i = 0; i < FLAKES; i++) {
    flakePos.push({
      x: (Math.random() - 0.5) * e * 2,
      y: Math.random() * 22,
      z: (Math.random() - 0.5) * e * 2,
      sc: 0.7 + Math.random() * 0.65,
      v: 2.6 + Math.random() * 1.6,
    });
  }
  scene.add(snow);

  const chimneySrc = chimneys.filter((_, i) => i % 3 === 0);
  const SMOKE = Math.max(1, chimneySrc.length);
  const smokeMat = new MeshBasicMaterial({
    map: smokeTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.22,
  });
  const smoke = new InstancedMesh(new PlaneGeometry(0.55, 0.55), smokeMat, SMOKE);
  const puffs: Puff[] = [];
  for (let i = 0; i < SMOKE; i++) {
    const src = chimneySrc[i] ?? chimneys[0] ?? { x: 0, y: 8, z: 0 };
    const ch = chimneys.indexOf(src);
    puffs.push({
      x: src.x,
      y: src.y,
      z: src.z,
      s: 0.55,
      life: (i % 3) / 3,
      ch: ch >= 0 ? ch : 0,
    });
  }
  scene.add(smoke);

  const TRACKS = 120;
  const trackMesh = new InstancedMesh(
    new PlaneGeometry(0.55, 0.95),
    new MeshBasicMaterial({ color: 0x5d6d80, transparent: true, opacity: 0.58, depthWrite: false }),
    TRACKS,
  );
  trackMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const trackQ = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  let trackI = 0;
  let trackAcc = 0;
  scene.add(trackMesh);

  const SPRAY = 24;
  const sprayMesh = new InstancedMesh(
    new PlaneGeometry(0.75, 0.75),
    new MeshBasicMaterial({ map: snowTex, transparent: true, depthWrite: false, opacity: 0.8 }),
    SPRAY,
  );
  scene.add(sprayMesh);

  const puffMat = new MeshBasicMaterial({
    map: puffTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
  });
  const puffMesh = new InstancedMesh(new PlaneGeometry(1, 1), puffMat, PARTICLE_POOL);
  puffMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  puffMesh.frustumCulled = false;
  scene.add(puffMesh);

  const chunkMat = new MeshLambertMaterial({ color: 0xf4f8fc, emissive: new Color(0x6a7380) });
  chunkMat.emissiveIntensity = 0.16;
  const chunkMesh = new InstancedMesh(new SphereGeometry(0.62, 8, 6), chunkMat, PARTICLE_POOL);
  chunkMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  chunkMesh.castShadow = true;
  chunkMesh.frustumCulled = false;
  scene.add(chunkMesh);

  const hatGeo = new BoxGeometry(1.15, 0.42, 1.15);
  const scarfGeo = new BoxGeometry(1.45, 0.26, 0.4);
  const hatMesh = new InstancedMesh(hatGeo, new MeshLambertMaterial({ color: 0x111111 }), 4);
  const scarfMesh = new InstancedMesh(scarfGeo, new MeshLambertMaterial({ color: 0xe53935 }), 4);
  hatMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scarfMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  hatMesh.frustumCulled = false;
  scarfMesh.frustumCulled = false;
  scene.add(hatMesh, scarfMesh);

  const exhaustMesh = new InstancedMesh(
    new PlaneGeometry(0.45, 0.45),
    new MeshBasicMaterial({
      map: smokeTex,
      color: 0xd8e4f0,
      transparent: true,
      depthWrite: false,
      opacity: 0.22,
    }),
    EXHAUST,
  );
  scene.add(exhaustMesh);
  const exhaust: { t: number; side: number }[] = [];
  for (let i = 0; i < EXHAUST; i++) exhaust.push({ t: i / EXHAUST, side: i % 2 === 0 ? -1 : 1 });

  const glowMat = new MeshBasicMaterial({
    color: 0xffe08a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const glow = new Mesh(new PlaneGeometry(1.8, 2.6), glowMat);
  glow.visible = false;
  scene.add(glow);
  const porch = new PointLight(0xffc45c, 0, 14, 2);
  porch.visible = false;
  scene.add(porch);
  let glowLife = 0;
  let glowX = 0;
  let glowY = 1.4;
  let glowZ = 0;

  const particles: Particle[] = [];
  for (let i = 0; i < PARTICLE_POOL; i++) {
    particles.push({
      x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0, s: 0.2, life: 0, decay: 1, gravity: 0, kind: "puff",
    });
  }
  let cursor = 0;

  function spawn(kind: Particle["kind"], x: number, y: number, z: number, bit: {
    vx: number; vy: number; vz: number; s: number; gravity: number; decay: number;
  }) {
    const slot = particles[cursor % PARTICLE_POOL]!;
    cursor += 1;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = bit.vx;
    slot.vy = bit.vy;
    slot.vz = bit.vz;
    slot.s = bit.s;
    slot.gravity = bit.gravity;
    slot.decay = bit.decay;
    slot.life = 1;
  }

  const hide = new Matrix4().makeScale(0, 0, 0);

  return {
    burstPuff(x: number, y: number, z: number) {
      for (const bit of burstOffsets(8)) spawn("puff", x, y, z, bit);
    },
    shatterSnowman(x: number, z: number, heading = 0) {
      const hx = Math.sin(heading);
      const hz = Math.cos(heading);
      const sx = -hz;
      const sz = hx;
      for (const bit of shatterOffsets(10, heading)) spawn("chunk", x, 1.15, z, bit);
      const [hat, scarf] = hatScarfOffsets(heading);
      if (hat) spawn("hat", x + sx * 1.9, 2.15, z + sz * 1.9, hat);
      if (scarf) spawn("scarf", x - sx * 1.9, 1.55, z - sz * 1.9, scarf);
      for (const bit of burstOffsets(4)) spawn("puff", x, 1.2, z, bit);
    },
    doorGlow(x: number, y: number, z: number) {
      glowLife = 1;
      glowX = x;
      glowY = y;
      glowZ = z;
      glow.position.set(x, y, z);
      glow.visible = true;
      porch.position.set(x, y + 0.4, z);
      porch.visible = true;
    },
    update(dt: number, car: CarState | null, camera: Camera) {
      const billboard = camera.quaternion;
      for (let i = 0; i < flakePos.length; i++) {
        const f = flakePos[i]!;
        f.y -= f.v * dt;
        f.x += Math.sin(f.y * 0.4 + i) * 0.35 * dt;
        if (f.y < 0) {
          f.y = 16 + Math.random() * 8;
          f.x = camera.position.x + (Math.random() - 0.5) * 42;
          f.z = camera.position.z + (Math.random() - 0.5) * 42;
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
        puff.y = src.y + puff.life * 2.4;
        puff.x = src.x + Math.sin(puff.life * 5 + i) * 0.28;
        puff.s = 0.45 + puff.life * 0.7;
        dummy.compose(p.set(puff.x, puff.y, puff.z), billboard, s.set(puff.s, puff.s, puff.s));
        smoke.setMatrixAt(i, dummy);
      }
      smoke.instanceMatrix.needsUpdate = true;

      if (car && Math.abs(car.speed) > 2.2) {
        trackAcc += dt * Math.abs(car.speed);
        if (trackAcc > 0.22) {
          trackAcc = 0;
          const hx = Math.sin(car.heading);
          const hz = Math.cos(car.heading);
          const sx = -hz;
          const sz = hx;
          for (const side of [-1, 1]) {
            dummy.compose(
              p.set(car.x - hx * 1.5 + sx * side * 0.7, 0.05, car.z - hz * 1.5 + sz * side * 0.7),
              q.setFromAxisAngle(new Vector3(0, 1, 0), car.heading).multiply(trackQ),
              s.set(1, 1, 1),
            );
            trackMesh.setMatrixAt(trackI % TRACKS, dummy);
            trackI += 1;
          }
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
            p.set(car.x - hx * 1.7 + px * 1.15, 0.28 + t * 1.15, car.z - hz * 1.7 + pz * 1.15),
            billboard,
            s.set(0.55 + t * 0.85, 0.55 + t * 0.85, 0.55 + t * 0.85),
          );
          sprayMesh.setMatrixAt(i, dummy);
        }
        sprayMesh.instanceMatrix.needsUpdate = true;
        sprayMesh.visible = true;
      } else {
        sprayMesh.visible = false;
      }

      if (car && Math.abs(car.speed) > 1.2) {
        exhaustMesh.visible = true;
        for (let i = 0; i < EXHAUST; i++) {
          const slot = exhaust[i]!;
          slot.t += dt * (0.85 + Math.abs(car.speed) * 0.04);
          if (slot.t > 1) slot.t -= 1;
          const off = exhaustOffset(car.heading, slot.side);
          const t = slot.t;
          dummy.compose(
            p.set(
              car.x + off.x - Math.sin(car.heading) * t * 1.6,
              off.y + t * 0.7,
              car.z + off.z - Math.cos(car.heading) * t * 1.6,
            ),
            billboard,
            s.set(0.22 + t * 0.45, 0.22 + t * 0.45, 0.22 + t * 0.45),
          );
          exhaustMesh.setMatrixAt(i, dummy);
        }
        exhaustMesh.instanceMatrix.needsUpdate = true;
      } else {
        exhaustMesh.visible = false;
      }

      let livePuff = false;
      let liveChunk = false;
      let hatI = 0;
      let scarfI = 0;
      for (let i = 0; i < hatMesh.count; i++) hatMesh.setMatrixAt(i, hide);
      for (let i = 0; i < scarfMesh.count; i++) scarfMesh.setMatrixAt(i, hide);
      for (let i = 0; i < particles.length; i++) {
        const bit = particles[i]!;
        if (bit.life <= 0) {
          puffMesh.setMatrixAt(i, hide);
          chunkMesh.setMatrixAt(i, hide);
          continue;
        }
        bit.life -= dt * bit.decay;
        bit.vy += bit.gravity * dt;
        bit.x += bit.vx * dt;
        bit.y += bit.vy * dt;
        bit.z += bit.vz * dt;
        if (bit.kind !== "puff" && bit.y < 0.18) {
          bit.y = 0.18;
          bit.vy *= -0.28;
          bit.vx *= 0.7;
          bit.vz *= 0.7;
        }
        const fade = bit.kind === "puff" ? Math.max(0, bit.life) : 0.82 + 0.18 * Math.max(0, bit.life);
        const sc = bit.s * fade;
        const spin = q.setFromAxisAngle(new Vector3(1, 1, 0).normalize(), (1 - bit.life) * 8);
        dummy.compose(p.set(bit.x, bit.y, bit.z), spin, s.set(sc, sc, sc));
        if (bit.kind === "puff") {
          dummy.compose(p.set(bit.x, bit.y, bit.z), billboard, s.set(sc, sc, sc));
          puffMesh.setMatrixAt(i, dummy);
          chunkMesh.setMatrixAt(i, hide);
          livePuff = true;
        } else if (bit.kind === "hat") {
          puffMesh.setMatrixAt(i, hide);
          chunkMesh.setMatrixAt(i, hide);
          if (hatI < hatMesh.count) hatMesh.setMatrixAt(hatI++, dummy);
        } else if (bit.kind === "scarf") {
          puffMesh.setMatrixAt(i, hide);
          chunkMesh.setMatrixAt(i, hide);
          if (scarfI < scarfMesh.count) scarfMesh.setMatrixAt(scarfI++, dummy);
        } else {
          chunkMesh.setMatrixAt(i, dummy);
          puffMesh.setMatrixAt(i, hide);
          liveChunk = true;
        }
      }
      puffMesh.instanceMatrix.needsUpdate = true;
      chunkMesh.instanceMatrix.needsUpdate = true;
      hatMesh.instanceMatrix.needsUpdate = true;
      scarfMesh.instanceMatrix.needsUpdate = true;
      puffMesh.visible = livePuff;
      chunkMesh.visible = liveChunk;
      hatMesh.visible = hatI > 0;
      scarfMesh.visible = scarfI > 0;

      if (glowLife > 0) {
        glowLife -= dt * 1.15;
        const a = Math.max(0, glowLife);
        glowMat.opacity = 0.85 * a;
        porch.intensity = 5.5 * a;
        glow.position.set(glowX, glowY, glowZ);
        glow.quaternion.copy(billboard);
        glow.visible = a > 0.02;
        porch.visible = a > 0.02;
      } else {
        glow.visible = false;
        porch.visible = false;
        porch.intensity = 0;
      }
    },
    pulseLights(mesh: InstancedMesh, t: number) {
      const c = new Color();
      for (let i = 0; i < mesh.count; i++) {
        const blink = 0.45 + 0.55 * Math.sin(t * 5 + i * 0.7);
        const base = [0xff3b3b, 0x3bff6a, 0xffd24a, 0x7ab8ff][i % 4]!;
        c.setHex(base).multiplyScalar(blink);
        mesh.setColorAt(i, c);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      scene.remove(snow, smoke, trackMesh, sprayMesh, puffMesh, chunkMesh, hatMesh, scarfMesh, exhaustMesh, glow, porch);
      snow.geometry.dispose();
      smoke.geometry.dispose();
      trackMesh.geometry.dispose();
      sprayMesh.geometry.dispose();
      puffMesh.geometry.dispose();
      chunkMesh.geometry.dispose();
      hatMesh.geometry.dispose();
      scarfMesh.geometry.dispose();
      (hatMesh.material as MeshLambertMaterial).dispose();
      (scarfMesh.material as MeshLambertMaterial).dispose();
      exhaustMesh.geometry.dispose();
      (exhaustMesh.material as MeshBasicMaterial).dispose();
      glow.geometry.dispose();
      flakeMat.dispose();
      smokeMat.dispose();
      puffMat.dispose();
      chunkMat.dispose();
      glowMat.dispose();
      snowTex.dispose();
      smokeTex.dispose();
      puffTex.dispose();
    },
  };
}
