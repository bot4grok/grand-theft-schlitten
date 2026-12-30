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

export function shatterOffsets(count: number): BurstBit[] {
  const bits: BurstBit[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.4;
    const up = 3.2 + (i % 2) * 1.1;
    bits.push({
      vx: Math.cos(a) * (2.6 + (i % 3) * 0.7),
      vy: up,
      vz: Math.sin(a) * (2.6 + (i % 3) * 0.7),
      s: 0.72 + (i % 3) * 0.22,
      gravity: -18,
      decay: 1.15,
    });
  }
  return bits;
}

export function exhaustOffset(heading: number, side: number): { x: number; y: number; z: number } {
  const hx = Math.sin(heading);
  const hz = Math.cos(heading);
  const px = -hz * side * 0.42;
  const pz = hx * side * 0.42;
  return { x: -hx * 3.05 + px, y: 0.55, z: -hz * 3.05 + pz };
}
