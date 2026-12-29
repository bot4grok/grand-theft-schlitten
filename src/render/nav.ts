import { wrapAngle } from "../core/config";

/** Screen-space compass: 0° is camera-forward (up on the HUD arrow). */
export function screenArrowDeg(camHeading: number, dx: number, dz: number): number {
  const world = Math.atan2(dx, dz);
  const rel = wrapAngle(world - camHeading);
  return (rel * 180) / Math.PI;
}

export function cameraHeadingFromLook(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return Math.atan2(toX - fromX, toZ - fromZ);
}
