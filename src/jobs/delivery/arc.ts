export type Vec3 = { x: number; y: number; z: number };

export function giftFlight(t: number, from: Vec3, to: Vec3): Vec3 {
  const u = 1 - t;
  const lift = Math.sin(t * Math.PI) * 2.5;
  return {
    x: u * from.x + t * to.x,
    y: u * from.y + t * to.y + lift,
    z: u * from.z + t * to.z,
  };
}

export function giftSpin(t: number): Vec3 {
  return { x: t * 9.4, y: t * 14.2, z: t * 6.1 };
}

export function giftLanded(t: number): boolean {
  return t >= 1;
}
