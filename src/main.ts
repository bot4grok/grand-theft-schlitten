import { parseSeedParam } from "./core/random";
import { createShell } from "./core/shell";
import { attachInput, createInput } from "./input/input";
import { loadKenney, type KenneyKit } from "./assets/kenney";
import { createChaseCamera } from "./render/chase-camera";
import { createPerformance } from "./render/performance";
import { createComposer, createRenderer } from "./render/renderer";
import { createOverlay } from "./ui/overlay";
import { Scene } from "three";

const canvas = document.querySelector("#game") as HTMLCanvasElement;
const overlayRoot = document.querySelector("#overlay") as HTMLElement;
const params = new URLSearchParams(location.search);
const debugOn = params.has("debug");
const qaOn = params.has("qa");
const seed = parseSeedParam(location.search);

const renderer = createRenderer(canvas);
const scene = new Scene();
const camera = createChaseCamera();
const composer = createComposer(renderer, scene, camera);
const perf = createPerformance(renderer);
const input = createInput();
attachInput(canvas, input);

let onRendered: (() => void) | undefined;
let paintDebug: (() => void) | undefined;
let shell: ReturnType<typeof createShell> | undefined;

const overlay = createOverlay(overlayRoot, {
  onStart: () => shell?.start(),
  onPause: () => shell?.pause(),
  onResume: () => shell?.resume(),
  onRestart: () => shell?.restart(),
});

function layout() {
  if (!shell) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  perf.applySize(w, h);
  composer.setSize(w, h);
  shell.layout(w, h);
  shell.requestRender();
  paintDebug?.();
}

function wireQaAndDebug(game: NonNullable<typeof shell>) {
  if (qaOn) {
    window.__GTS_QA__ = {
      start() {
        game.start();
        perf.holdLoop();
      },
      stop() {
        perf.holdLoop();
      },
      keys(codes: string[]) {
        input.blur();
        for (const code of codes) input.keyDown(code);
      },
      step(n: number) {
        game.qaStep(n);
      },
      pose(x: number, z: number, heading: number, speed: number) {
        game.qaPose(x, z, heading, speed);
      },
      car() {
        return game.getCar();
      },
      town() {
        return game.getTown();
      },
      jobHouse() {
        const id = game.getJob()?.houseId() ?? null;
        if (id === null) return null;
        return game.getTown()?.houses.find((h) => h.id === id) ?? null;
      },
    };
  }

  if (debugOn) {
    window.__GTS_END__ = () => game.endRound();
    void import("./ui/debug").then(({ mountDebugOverlay }) => {
      const debug = mountDebugOverlay(renderer, () => perf.getDpr(), () => ({
        hidden: perf.isHidden(),
        seed: game.getSeed(),
        calls: composer.sceneStats.calls,
        triangles: composer.sceneStats.triangles,
      }));
      onRendered = () => debug.onRendered();
      paintDebug = () => debug.paint();
      debug.paint();
    });
  }
}

async function boot() {
  let kit: KenneyKit | undefined;
  try {
    kit = await loadKenney();
  } catch (err) {
    console.warn("Kenney kit missing, using procedural meshes", err);
  }

  shell = createShell({
    renderer,
    scene,
    camera,
    overlay,
    perf,
    input,
    composer,
    seed,
    kit,
    onRendered: () => onRendered?.(),
  });

  window.addEventListener("resize", layout);
  window.visualViewport?.addEventListener("resize", layout);

  layout();
  shell.boot();
  wireQaAndDebug(shell);
}

void boot();
