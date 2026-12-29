import {
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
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

  const zoneMat = new MeshBasicMaterial({ color: 0x7dffb2, transparent: true, opacity: 0.55 });
  const zone = new Mesh(new BoxGeometry(1, 1, 1), zoneMat);
  zone.visible = false;
  scene.add(zone);

  const gift = new Mesh(new BoxGeometry(0.55, 0.45, 0.55), new MeshBasicMaterial({ color: 0xc0392b }));
  const ribbon = new Mesh(new BoxGeometry(0.58, 0.12, 0.12), new MeshBasicMaterial({ color: 0xf4e6c3 }));
  const ribbon2 = new Mesh(new BoxGeometry(0.12, 0.12, 0.58), new MeshBasicMaterial({ color: 0xf4e6c3 }));
  const bow = new Mesh(new BoxGeometry(0.28, 0.18, 0.18), new MeshBasicMaterial({ color: 0xf4d27a }));
  bow.position.y = 0.28;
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
      zone.position.set((z.minX + z.maxX) / 2, 0.14, (z.minZ + z.maxZ) / 2);
      zone.scale.set(z.maxX - z.minX, 0.22, z.maxZ - z.minZ);
      zone.visible = true;
      flying = null;
      done = false;
    },
    update(dt: number, car: CarState) {
      if (!house || !ctx || done) return;
      const pulse = 0.4 + 0.25 * Math.sin(performance.now() / 220);
      zoneMat.opacity = pulse;
      zoneMat.color = new Color().setHSL(0.42, 0.85, 0.55 + 0.1 * Math.sin(performance.now() / 180));
      if (!flying) {
        const hit = carCircles(car).some((c) => inZone(c.x, c.z, house!));
        if (hit) {
          ctx.playSfx("drop");
          flying = {
            t: 0,
            sx: car.x,
            sy: 1.8,
            sz: car.z,
            tx: house.door.x,
            ty: 1.4,
            tz: house.door.z,
          };
          gift.visible = true;
        }
        return;
      }
      flying.t += dt / 0.65;
      const t = Math.min(1, flying.t);
      const pos = giftFlight(t, { x: flying.sx, y: flying.sy, z: flying.sz }, { x: flying.tx, y: flying.ty, z: flying.tz });
      gift.position.set(pos.x, pos.y, pos.z);
      const spin = giftSpin(t);
      gift.rotation.set(spin.x, spin.y, spin.z);
      if (giftLanded(t)) {
        done = true;
        gift.visible = false;
        zone.visible = false;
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
      gift.visible = false;
      scene.remove(zone, gift);
      zone.geometry.dispose();
      zoneMat.dispose();
      gift.geometry.dispose();
      (gift.material as MeshBasicMaterial).dispose();
      ribbon.geometry.dispose();
      (ribbon.material as MeshBasicMaterial).dispose();
      ribbon2.geometry.dispose();
      (ribbon2.material as MeshBasicMaterial).dispose();
      bow.geometry.dispose();
      (bow.material as MeshBasicMaterial).dispose();
    },
  };
}
