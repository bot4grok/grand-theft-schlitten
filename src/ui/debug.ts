import type { WebGLRenderer } from "three";

export function mountDebugOverlay(
  renderer: WebGLRenderer,
  getDpr: () => number,
  getExtra?: () => { hidden: boolean; seed: number | null; calls?: number; triangles?: number },
) {
  const el = document.createElement("div");
  el.id = "debug";
  document.body.append(el);

  let frames = 0;
  let fps = 0;
  let frameMs = 0;
  let last = performance.now();
  let fpsWindow = last;

  function paint() {
    const info = renderer.info;
    const extra = getExtra?.();
    const stats = {
      fps,
      frameMs,
      dpr: getDpr(),
      calls: extra?.calls ?? info.render.calls,
      triangles: extra?.triangles ?? info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      hidden: extra?.hidden ?? false,
      seed: extra?.seed ?? null,
    };
    window.__GTS_STATS__ = stats;
    el.textContent =
      `FPS ${stats.fps.toFixed(0)}\n` +
      `${stats.frameMs.toFixed(1)} ms\n` +
      `DPR ${stats.dpr.toFixed(2)}\n` +
      `draws ${stats.calls}\n` +
      `tris ${stats.triangles}\n` +
      `geo ${stats.geometries} tex ${stats.textures}`;
  }

  return {
    onRendered() {
      const now = performance.now();
      frameMs = now - last;
      last = now;
      frames += 1;
      if (now - fpsWindow >= 500) {
        fps = (frames * 1000) / (now - fpsWindow);
        frames = 0;
        fpsWindow = now;
      }
      paint();
    },
    paint,
  };
}
