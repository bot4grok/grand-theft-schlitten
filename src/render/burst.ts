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
    const side = (i % 2 === 0 ? 1 : -1) * (3.1 + (i % 3) * 0.7);
    const fwd = 2.2 + (i % 3) * 0.45;
    bits.push({
      vx: hx * fwd + sx * side,
      vy: 7.2 + (i % 2) * 1.6,
      vz: hz * fwd + sz * side,
      s: 1.15 + (i % 3) * 0.18,
      gravity: -11,
      decay: 0.32,
    });
  }
  return bits;
}

export function hatScarfOffsets(heading = 0): BurstBit[] {
  const hx = Math.sin(heading);
  const hz = Math.cos(heading);
  const sx = -hz;
  const sz = hx;
  return [
    {
      vx: hx * 1.8 + sx * 3.4,
      vy: 8.4,
      vz: hz * 1.8 + sz * 3.4,
      s: 1.35,
      gravity: -10,
      decay: 0.28,
    },
    {
      vx: hx * 1.4 - sx * 3.6,
      vy: 7.2,
      vz: hz * 1.4 - sz * 3.6,
      s: 1.2,
      gravity: -9.5,
      decay: 0.3,
    },
  ];
}

export function exhaustOffset(heading: number, side: number): { x: number; y: number; z: number } {
  const hx = Math.sin(heading);
  const hz = Math.cos(heading);
  const px = -hz * side * 0.22;
  const pz = hx * side * 0.22;
  return { x: -hx * 3.55 + px, y: 0.42, z: -hz * 3.55 + pz };
}
