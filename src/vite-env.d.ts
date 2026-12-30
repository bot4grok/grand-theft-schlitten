/// <reference types="vite/client" />

type GtsStats = {
  fps: number;
  frameMs: number;
  dpr: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  hidden: boolean;
  seed: number | null;
};

interface Window {
  __GTS_STATS__?: GtsStats;
  __GTS_END__?: () => void;
  __GTS_QA__?: {
    start: () => void;
    stop: () => void;
    keys: (codes: string[]) => void;
    step: (n: number) => void;
    pose: (x: number, z: number, heading: number, speed: number) => void;
    car: () => { x: number; z: number; heading: number; speed: number } | null;
    town: () => { obstacles: { id: string; kind: string; aabb: { minX: number; maxX: number; minZ: number; maxZ: number }; live: boolean }[] } | null;
    jobHouse: () => {
      zone: { minX: number; maxX: number; minZ: number; maxZ: number };
      door: { x: number; z: number };
    } | null;
  };
}
