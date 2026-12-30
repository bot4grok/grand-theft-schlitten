import {
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Scene,
} from "three";
import type { Rng } from "../../core/random";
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
  const beaconMat = new MeshBasicMaterial({ color: 0xb8ffd4, transparent: true, opacity: 0.28 });
  const beacon = new Mesh(new BoxGeometry(1, 1, 1), beaconMat);
  beacon.visible = false;
  scene.add(beacon);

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
      beacon.position.set(zx, 1.6, zz);
      beacon.scale.set(1.15, 3.1, 1.15);
      beacon.visible = true;
      flying = null;
      done = false;
    },
    update(dt: number, car: CarState) {
      if (!house || !ctx || done) return;
      const pulse = 0.55 + 0.28 * Math.sin(performance.now() / 220);
      zoneMat.opacity = pulse;
      zoneMat.color = new Color().setHSL(0.42, 0.9, 0.58 + 0.12 * Math.sin(performance.now() / 180));
      beaconMat.opacity = 0.18 + 0.14 * Math.sin(performance.now() / 160);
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
        beacon.visible = false;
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
      beacon.visible = false;
      gift.visible = false;
      scene.remove(zone, beacon, gift);
      zone.geometry.dispose();
      zoneMat.dispose();
      beacon.geometry.dispose();
      beaconMat.dispose();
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
