import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Scene,
  SphereGeometry,
} from "three";
import type { Rng } from "../../core/random";
import { PILLAR_HEIGHT, pillarOpacity } from "../../render/nav";
import type { House } from "../../town/generate";
import { pickHouse } from "../../town/route";
import type { CarState } from "../../vehicle/car";
import { carCircles } from "../../vehicle/car";
import type { JobContext, JobModule } from "../types";
import { giftFlight, giftLanded, giftSpin } from "./arc";

function inZone(x: number, z: number, house: House): boolean {
  const z0 = house.zone;
  return x >= z0.minX && x <= z0.maxX && z >= z0.minZ && z <= z0.maxZ;
}

export function createDeliveryJob(scene: Scene, previousId: number | null): JobModule {
  let ctx: JobContext | null = null;
  let house: House | null = null;
  let length = 0;
  let flying: { t: number; sx: number; sy: number; sz: number; tx: number; ty: number; tz: number } | null = null;
  let done = false;

  const zoneMat = new MeshBasicMaterial({ color: 0x6dff9a, transparent: true, opacity: 0.72 });
  const zone = new Mesh(new BoxGeometry(1, 1, 1), zoneMat);
  zone.visible = false;
  scene.add(zone);

  const coreMat = new MeshBasicMaterial({
    color: 0xfff6c8,
    transparent: true,
    opacity: 0.92,
    fog: false,
    depthWrite: false,
  });
  const haloMat = new MeshBasicMaterial({
    color: 0xffd24a,
    transparent: true,
    opacity: 0.42,
    fog: false,
    depthWrite: false,
  });
  const capMat = new MeshBasicMaterial({
    color: 0xfff8de,
    transparent: true,
    opacity: 0.95,
    fog: false,
    depthWrite: false,
  });
  const core = new Mesh(new CylinderGeometry(0.22, 0.42, PILLAR_HEIGHT, 10), coreMat);
  const halo = new Mesh(new CylinderGeometry(0.85, 1.35, PILLAR_HEIGHT, 10), haloMat);
  const cap = new Mesh(new SphereGeometry(0.85, 12, 10), capMat);
  core.visible = false;
  halo.visible = false;
  cap.visible = false;
  core.frustumCulled = false;
  halo.frustumCulled = false;
  cap.frustumCulled = false;
  core.renderOrder = 2;
  halo.renderOrder = 1;
  cap.renderOrder = 3;
  scene.add(core, halo, cap);

  const gift = new Mesh(
    new BoxGeometry(0.72, 0.58, 0.72),
    new MeshLambertMaterial({ color: 0xe11d38, emissive: new Color(0x1a0404) }),
  );
  const ribbon = new Mesh(new BoxGeometry(0.86, 0.12, 0.14), new MeshLambertMaterial({ color: 0xf0d24a }));
  const ribbon2 = new Mesh(new BoxGeometry(0.14, 0.12, 0.86), new MeshLambertMaterial({ color: 0xf0d24a }));
  const bow = new Mesh(new BoxGeometry(0.28, 0.16, 0.2), new MeshLambertMaterial({ color: 0xe8c43a }));
  bow.position.y = 0.38;
  gift.add(ribbon, ribbon2, bow);
  gift.visible = false;
  scene.add(gift);

  function placePillar(zx: number, zz: number) {
    const y = PILLAR_HEIGHT / 2;
    core.position.set(zx, y, zz);
    halo.position.set(zx, y, zz);
    cap.position.set(zx, PILLAR_HEIGHT + 0.2, zz);
    core.visible = true;
    halo.visible = true;
    cap.visible = true;
  }

  function hidePillar() {
    core.visible = false;
    halo.visible = false;
    cap.visible = false;
  }

  return {
    id: "delivery",
    start(next: JobContext, random: Rng) {
      ctx = next;
      const prev = previousId === null ? null : next.town.houses.find((h) => h.id === previousId) ?? null;
      const picked = pickHouse(next.town, prev, () => random.next());
      house = picked.house;
      length = picked.length;
      const z = house.zone;
      const zx = (z.minX + z.maxX) / 2;
      const zz = (z.minZ + z.maxZ) / 2;
      zone.position.set(zx, 0.22, zz);
      zone.scale.set(z.maxX - z.minX, 0.4, z.maxZ - z.minZ);
      zone.visible = true;
      placePillar(zx, zz);
      flying = null;
      done = false;
    },
    update(dt: number, car: CarState) {
      if (!house || !ctx || done) return;
      const pulse = 0.55 + 0.28 * Math.sin(performance.now() / 220);
      zoneMat.opacity = pulse;
      zoneMat.color = new Color().setHSL(0.42, 0.9, 0.58 + 0.12 * Math.sin(performance.now() / 180));
      const zx = (house.zone.minX + house.zone.maxX) / 2;
      const zz = (house.zone.minZ + house.zone.maxZ) / 2;
      const dist = Math.hypot(car.x - zx, car.z - zz);
      const fade = pillarOpacity(dist);
      coreMat.opacity = fade.core;
      haloMat.opacity = fade.halo;
      capMat.opacity = 0.22 + fade.core * 0.78;
      if (!flying) {
        const hit = carCircles(car).some((c) => inZone(c.x, c.z, house!));
        if (hit) {
          ctx.playSfx("drop");
          flying = {
            t: 0,
            sx: car.x,
            sy: 2.4,
            sz: car.z,
            tx: house.door.x,
            ty: 1.4,
            tz: house.door.z,
          };
          gift.visible = true;
        }
        return;
      }
      flying.t += dt / 0.9;
      const t = Math.min(1, flying.t);
      const pos = giftFlight(t, { x: flying.sx, y: flying.sy, z: flying.sz }, { x: flying.tx, y: flying.ty, z: flying.tz });
      gift.position.set(pos.x, pos.y, pos.z);
      const spin = giftSpin(t);
      gift.rotation.set(spin.x, spin.y, spin.z);
      if (giftLanded(t)) {
        done = true;
        gift.visible = false;
        zone.visible = false;
        hidePillar();
        ctx.celebrate("gift", flying.tx, flying.ty, flying.tz);
        ctx.playSfx("ok");
        ctx.complete({ points: 0, timeBonus: 0, fast: false, pathLength: length });
      }
    },
    target() {
      if (!house) return { x: 0, z: 0 };
      return { x: (house.zone.minX + house.zone.maxX) / 2, z: (house.zone.minZ + house.zone.maxZ) / 2 };
    },
    houseId() {
      return house?.id ?? null;
    },
    pathLength() {
      return length;
    },
    dispose() {
      zone.visible = false;
      hidePillar();
      gift.visible = false;
      scene.remove(zone, core, halo, cap, gift);
      zone.geometry.dispose();
      zoneMat.dispose();
      core.geometry.dispose();
      coreMat.dispose();
      halo.geometry.dispose();
      haloMat.dispose();
      cap.geometry.dispose();
      capMat.dispose();
      gift.geometry.dispose();
      (gift.material as MeshLambertMaterial).dispose();
      ribbon.geometry.dispose();
      (ribbon.material as MeshLambertMaterial).dispose();
      ribbon2.geometry.dispose();
      (ribbon2.material as MeshLambertMaterial).dispose();
      bow.geometry.dispose();
      (bow.material as MeshLambertMaterial).dispose();
    },
  };
}
