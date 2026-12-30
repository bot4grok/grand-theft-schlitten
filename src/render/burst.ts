export type BurstBit = {
  vx: number;
  vy: number;
  vz: number;
  s: number;
  gravity: number;
  decay: number;
};

export function burstOffsets(count: number): BurstBit[] {
  const bits: BurstBit[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    bits.push({
      vx: Math.cos(a) * 1.4,
      vy: 2.4 + (i % 3) * 0.35,
      vz: Math.sin(a) * 1.4,
      s: 0.45 + (i % 3) * 0.12,
      gravity: -0.4,
      decay: 1.6,
    });
  }
  return bits;
}

export function shatterOffsets(count: number, heading = 0): BurstBit[] {
  const bits: BurstBit[] = [];
  const hx = Math.sin(heading);
  const hz = Math.cos(heading);
  const sx = -hz;
  const sz = hx;
  for (let i = 0; i < count; i++) {
    const side = (i % 2 === 0 ? 1 : -1) * (4.4 + (i % 3) * 1.35);
    const fwd = 5.2 + (i % 3) * 1.2;
    bits.push({
      vx: hx * fwd + sx * side,
      vy: 5.4 + (i % 2) * 1.6,
      vz: hz * fwd + sz * side,
      s: 1.15 + (i % 3) * 0.35,
      gravity: -12,
      decay: 0.7,
    });
  }
  return bits;
}

export function exhaustOffset(heading: number, side: number): { x: number; y: number; z: number } {
  const hx = Math.sin(heading);
  const hz = Math.cos(heading);
  const px = -hz * side * 0.28;
  const pz = hx * side * 0.28;
  return { x: -hx * 3.75 + px, y: 0.38, z: -hz * 3.75 + pz };
}
