import {
  ACESFilmicToneMapping,
  Color,
  PCFSoftShadowMap,
  Vector2,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { PerspectiveCamera, Scene } from "three";
import { FOG_COLOR } from "../core/config";

export type SceneStats = { calls: number; triangles: number };

export function createRenderer(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
    stencil: false,
    alpha: false,
  });
  renderer.setClearColor(new Color(FOG_COLOR));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  return renderer;
}

export function createComposer(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
  const composer = new EffectComposer(renderer);
  const scenePass = new RenderPass(scene, camera);
  const sceneStats: SceneStats = { calls: 0, triangles: 0 };
  const orig = scenePass.render.bind(scenePass);
  scenePass.render = ((gl, writeBuffer, readBuffer, deltaTime, maskActive) => {
    gl.info.autoReset = true;
    orig(gl, writeBuffer, readBuffer, deltaTime, maskActive);
    sceneStats.calls = gl.info.render.calls;
    sceneStats.triangles = gl.info.render.triangles;
    gl.info.autoReset = false;
  }) as typeof scenePass.render;
  composer.addPass(scenePass);
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.34, 0.42, 0.72);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return Object.assign(composer, { sceneStats });
}

export { FOG_COLOR };
