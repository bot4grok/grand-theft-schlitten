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
    const side = (i % 2 === 0 ? 1 : -1) * (0.85 + (i % 3) * 0.25);
    const fwd = 0.9 + (i % 3) * 0.2;
    bits.push({
      vx: hx * fwd + sx * side,
      vy: 1.8 + (i % 2) * 0.4,
      vz: hz * fwd + sz * side,
      s: 0.88 + (i % 3) * 0.1,
      gravity: -8,
      decay: 0.18,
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
      vx: hx * 0.7 + sx * 0.85,
      vy: 2.2,
      vz: hz * 0.7 + sz * 0.85,
      s: 1.05,
      gravity: -7,
      decay: 0.14,
    },
    {
      vx: hx * 0.55 - sx * 0.95,
      vy: 1.8,
      vz: hz * 0.55 - sz * 0.95,
      s: 0.92,
      gravity: -6.5,
      decay: 0.16,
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
