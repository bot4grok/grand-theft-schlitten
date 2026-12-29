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
}
