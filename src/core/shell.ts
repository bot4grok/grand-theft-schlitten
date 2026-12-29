import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { createPerformance } from "../render/performance";
import { createFsm } from "./fsm";

export const FIXED_DT = 1 / 60;
export const MAX_STEPS = 4;

type Performance = ReturnType<typeof createPerformance>;

export function advanceSimulation(
  accumulator: number,
  step: (dt: number) => void,
): number {
  let acc = accumulator;
  let n = 0;
  while (acc >= FIXED_DT && n < MAX_STEPS) {
    step(FIXED_DT);
    acc -= FIXED_DT;
    n += 1;
  }
  if (n === MAX_STEPS) return 0;
  return acc;
}

export function createShell(opts: {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  perf: Performance;
  onRendered?: () => void;
}) {
  const { renderer, scene, camera, perf } = opts;
  const fsm = createFsm("playing");
  let lastTime = 0;
  let accumulator = 0;

  function render() {
    renderer.render(scene, camera);
    opts.onRendered?.();
  }

  function simulate(_dt: number) {
    // Vehicle and jobs hook in here in later phases.
  }

  perf.setOnFrame((now) => {
    if (lastTime === 0) lastTime = now;
    const elapsed = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    if (fsm.getState() === "playing") {
      accumulator = advanceSimulation(accumulator + elapsed, simulate);
    }
    render();
  });

  perf.setVisibilityHandlers(
    () => {
      lastTime = 0;
    },
    () => {
      lastTime = 0;
      if (!perf.isLooping()) perf.startLoop();
    },
  );

  return {
    boot() {
      lastTime = 0;
      accumulator = 0;
      render();
      perf.startLoop();
    },
    getState() {
      return fsm.getState();
    },
    requestRender() {
      if (!perf.isLooping()) render();
    },
  };
}
