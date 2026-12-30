import {
  CAR_ACCEL,
  CAR_AXLE,
  CAR_BRAKE,
  CAR_COAST,
  CAR_MAX_SPEED,
  CAR_RADIUS,
  CAR_REVERSE_SPEED,
  CAR_SLIP,
  CAR_STEER,
  CAR_STEER_SMOOTH,
  IMPULSE_DEG,
  IMPULSE_TIME,
  MAX_QUEUED_DEG,
  clamp,
  wrapAngle,
} from "../core/config";
import type { DriveInput } from "../input/input";
import type { Aabb, CollisionWorld } from "../town/collision";
import { resolveCar } from "../town/collision";

export type CarState = {
  x: number;
  z: number;
  heading: number;
  speed: number;
  vx: number;
  vz: number;
  queuedDeg: number;
  steer: number;
  roll: number;
  bounce: number;
  bounceVel: number;
  wheel: number;
  shake: number;
  turnRate: number;
};

export function createCar(x: number, z: number, heading: number): CarState {
  return {
    x,
    z,
    heading,
    speed: 0,
    vx: 0,
    vz: 0,
    queuedDeg: 0,
    steer: 0,
    roll: 0,
    bounce: 0,
    bounceVel: 0,
    wheel: 0,
    shake: 0,
    turnRate: 0,
  };
}

function enqueueTurn(car: CarState, impulseDeg: number) {
  if (impulseDeg === 0) return;
  const next = car.queuedDeg + impulseDeg;
  if (Math.abs(next) > MAX_QUEUED_DEG + 1e-6 && Math.abs(next) > Math.abs(car.queuedDeg)) {
    return;
  }
  car.queuedDeg = clamp(next, -MAX_QUEUED_DEG, MAX_QUEUED_DEG);
}

export function updateCar(car: CarState, dt: number, input: DriveInput, world: CollisionWorld) {
  if (input.cancelTurns) car.queuedDeg = 0;
  enqueueTurn(car, input.turnImpulse);

  const maxSpeed = input.throttle < 0 ? CAR_REVERSE_SPEED : CAR_MAX_SPEED;
  let target = input.throttle * maxSpeed;
  if (input.brake) target = 0;
  const rate = input.brake || Math.abs(target) < Math.abs(car.speed) ? CAR_BRAKE : CAR_ACCEL;
  if (input.throttle === 0 && !input.brake) {
    const coast = Math.sign(car.speed) * Math.min(Math.abs(car.speed), CAR_COAST * dt);
    car.speed -= coast;
  } else {
    const delta = target - car.speed;
    const step = Math.sign(delta) * Math.min(Math.abs(delta), rate * dt);
    car.speed += step;
  }
  car.speed = clamp(car.speed, -CAR_REVERSE_SPEED, CAR_MAX_SPEED);

  car.steer = lerpVis(car.steer, input.steer, dt, CAR_STEER_SMOOTH);

  const moving = Math.abs(car.speed) > 0.35;
  if (moving) {
    const steerSign = car.speed < 0 ? -1 : 1;
    car.heading = wrapAngle(car.heading - car.steer * CAR_STEER * steerSign * dt);
    const maxRate = IMPULSE_DEG / IMPULSE_TIME;
    const targetRate =
      car.queuedDeg === 0 ? 0 : Math.sign(car.queuedDeg) * Math.min(Math.abs(car.queuedDeg) / 0.22, maxRate);
    car.turnRate += (targetRate - car.turnRate) * (1 - Math.exp(-9 * dt));
    let step = car.turnRate * dt;
    if (Math.abs(step) > Math.abs(car.queuedDeg) || car.queuedDeg === 0) {
      step = car.queuedDeg;
      car.turnRate = 0;
    }
    if (step !== 0) {
      car.heading = wrapAngle(car.heading + (step * Math.PI) / 180);
      car.queuedDeg -= step;
    }
  }

  const hx = Math.sin(car.heading);
  const hz = Math.cos(car.heading);
  const tx = hx * car.speed;
  const tz = hz * car.speed;
  const slip = 1 - Math.exp(-CAR_SLIP * dt);
  car.vx += (tx - car.vx) * slip;
  car.vz += (tz - car.vz) * slip;
  car.x += car.vx * dt;
  car.z += car.vz * dt;

  const hit = resolveCar(car, CAR_RADIUS, CAR_AXLE, world);
  if (hit.hitWall) {
    car.speed *= 0.82;
    car.vx *= 0.82;
    car.vz *= 0.82;
    car.bounceVel = 1.1;
    car.shake = Math.min(0.35, car.shake + 0.12);
  }

  const steerAmount = moving ? car.steer + Math.sign(car.queuedDeg) * 0.35 : 0;
  car.roll = lerpVis(car.roll, -steerAmount * 0.12, dt, 5);
  car.bounceVel += -car.bounce * 28 * dt;
  car.bounceVel *= Math.exp(-7 * dt);
  car.bounce += car.bounceVel * dt;
  car.wheel += car.speed * dt * 0.95;
  car.shake *= Math.exp(-5.5 * dt);

  return hit;
}

function lerpVis(a: number, b: number, dt: number, rate: number): number {
  return a + (b - a) * (1 - Math.exp(-rate * dt));
}

export function carCircles(car: CarState): { x: number; z: number }[] {
  const hx = Math.sin(car.heading);
  const hz = Math.cos(car.heading);
  return [
    { x: car.x + hx * CAR_AXLE, z: car.z + hz * CAR_AXLE },
    { x: car.x - hx * CAR_AXLE, z: car.z - hz * CAR_AXLE },
  ];
}

export function carAabbHint(car: CarState): Aabb {
  const r = CAR_RADIUS + CAR_AXLE;
  return { minX: car.x - r, maxX: car.x + r, minZ: car.z - r, maxZ: car.z + r };
}
