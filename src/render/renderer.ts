import { Color, WebGLRenderer } from "three";

export const FOG_COLOR = 0xb7c9dc;

export function createRenderer(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "low-power",
    stencil: false,
    alpha: false,
  });
  renderer.setClearColor(new Color(FOG_COLOR));
  renderer.shadowMap.enabled = false;
  return renderer;
}
