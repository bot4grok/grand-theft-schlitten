import { Color, DirectionalLight, Fog, HemisphereLight, Scene } from "three";
import { parseSeedParam } from "./core/random";
import { createShell } from "./core/shell";
import { applyAspect, createChaseCamera, FOG_FAR, FOG_NEAR } from "./render/chase-camera";
import { createPerformance } from "./render/performance";
import { createRenderer, FOG_COLOR } from "./render/renderer";
import { addPlaceholderTown } from "./town/build-meshes";

const canvas = document.querySelector("#game") as HTMLCanvasElement;
const debugOn = new URLSearchParams(location.search).has("debug");
const seed = parseSeedParam(location.search);

const renderer = createRenderer(canvas);
const scene = new Scene();
scene.background = new Color(FOG_COLOR);
scene.fog = new Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);

const hemi = new HemisphereLight(0xdde8f5, 0x8a9aaa, 1.05);
scene.add(hemi);
const sun = new DirectionalLight(0xfff1d6, 0.55);
sun.position.set(40, 80, 20);
sun.castShadow = false;
scene.add(sun);

addPlaceholderTown(scene);
const camera = createChaseCamera();
const perf = createPerformance(renderer);

let onRendered: (() => void) | undefined;
let paintDebug: (() => void) | undefined;

const shell = createShell({
  renderer,
  scene,
  camera,
  perf,
  onRendered: () => onRendered?.(),
});

function layout() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  perf.applySize(w, h);
  applyAspect(camera, w, h);
  shell.requestRender();
  paintDebug?.();
}

window.addEventListener("resize", layout);
window.visualViewport?.addEventListener("resize", layout);

layout();
shell.boot();

if (debugOn) {
  void import("./ui/debug").then(({ mountDebugOverlay }) => {
    const debug = mountDebugOverlay(renderer, () => perf.getDpr(), () => ({
      hidden: perf.isHidden(),
      seed,
    }));
    onRendered = () => debug.onRendered();
    paintDebug = () => debug.paint();
    debug.paint();
  });
}
