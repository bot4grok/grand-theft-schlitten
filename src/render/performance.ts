import type { WebGLRenderer } from "three";

export const MOBILE_FPS = 30;
export const DESKTOP_FPS = 60;
export const MOBILE_MAX_DPR = 1.5;
export const DESKTOP_MAX_DPR = 2;
export const MOBILE_MAX_PIXELS = 1_200_000;
export const LOW_FPS = 25;
export const LOW_FPS_HOLD_MS = 3000;
export const DPR_STEP = 0.25;
export const MIN_QUALITY_DPR = 1;

export function detectMobile(userAgent: string, coarsePointer: boolean): boolean {
  if (coarsePointer) return true;
  return /Mobi|Android|iPhone|iPad|iPod/i.test(userAgent);
}

export function capPixelRatio(opts: {
  cssWidth: number;
  cssHeight: number;
  devicePixelRatio: number;
  isMobile: boolean;
  qualityFloor: number;
}): number {
  const hardCap = opts.isMobile ? MOBILE_MAX_DPR : DESKTOP_MAX_DPR;
  let dpr = Math.min(Math.max(opts.devicePixelRatio, 0.5), hardCap, opts.qualityFloor);
  const w = Math.max(1, opts.cssWidth);
  const h = Math.max(1, opts.cssHeight);
  if (opts.isMobile && w * h * dpr * dpr > MOBILE_MAX_PIXELS) {
    dpr = Math.sqrt(MOBILE_MAX_PIXELS / (w * h));
  }
  return dpr;
}

export function nextQualityFloor(
  currentFloor: number,
  fps: number,
  lowFpsMs: number,
  dtMs: number,
): { floor: number; lowFpsMs: number } {
  if (fps >= LOW_FPS) return { floor: currentFloor, lowFpsMs: 0 };
  const held = lowFpsMs + dtMs;
  if (held >= LOW_FPS_HOLD_MS && currentFloor > MIN_QUALITY_DPR) {
    return {
      floor: Math.max(MIN_QUALITY_DPR, currentFloor - DPR_STEP),
      lowFpsMs: 0,
    };
  }
  return { floor: currentFloor, lowFpsMs: held };
}

export function shouldSkipFrame(hidden: boolean, elapsedMs: number, frameMs: number): boolean {
  if (hidden) return true;
  return elapsedMs < frameMs - 0.5;
}

export function createPerformance(renderer: WebGLRenderer) {
  const isMobile = detectMobile(
    navigator.userAgent,
    window.matchMedia("(pointer: coarse)").matches,
  );
    const frameMs = 1000 / DESKTOP_FPS;
  let hidden = document.hidden;
  let looping = false;
  let raf = 0;
  let lastStamp = 0;
  let dpr = 1;
  let qualityFloor = isMobile ? MOBILE_MAX_DPR : DESKTOP_MAX_DPR;
  let fps = isMobile ? MOBILE_FPS : DESKTOP_FPS;
  let fpsFrames = 0;
  let fpsWindow = 0;
  let lowFpsMs = 0;
  let lastFpsSample = 0;
  let onFrame: ((now: number) => void) | null = null;
  let onHidden: (() => void) | null = null;
  let onVisible: (() => void) | null = null;
  let held = false;
  let lastCssW = 0;
  let lastCssH = 0;

  function applySize(cssWidth: number, cssHeight: number) {
    lastCssW = Math.max(1, cssWidth);
    lastCssH = Math.max(1, cssHeight);
    dpr = capPixelRatio({
      cssWidth: lastCssW,
      cssHeight: lastCssH,
      devicePixelRatio: window.devicePixelRatio || 1,
      isMobile,
      qualityFloor,
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(lastCssW, lastCssH, false);
  }

  function noteFrame(now: number) {
    if (fpsWindow === 0) {
      fpsWindow = now;
      lastFpsSample = now;
      return;
    }
    fpsFrames += 1;
    const windowMs = now - fpsWindow;
    if (windowMs >= 500) {
      fps = (fpsFrames * 1000) / windowMs;
      fpsFrames = 0;
      fpsWindow = now;
      if (isMobile) {
        const dt = now - lastFpsSample;
        const next = nextQualityFloor(qualityFloor, fps, lowFpsMs, dt);
        lowFpsMs = next.lowFpsMs;
        if (next.floor !== qualityFloor) {
          qualityFloor = next.floor;
          applySize(lastCssW, lastCssH);
        }
      }
      lastFpsSample = now;
    }
  }

  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    if (shouldSkipFrame(hidden, now - lastStamp, frameMs)) return;
    lastStamp = now;
    noteFrame(now);
    onFrame?.(now);
  }

  function startLoop() {
    if (held || looping) return;
    looping = true;
    lastStamp = 0;
    fpsWindow = 0;
    fpsFrames = 0;
    raf = requestAnimationFrame(tick);
  }

  function stopLoop() {
    looping = false;
    if (raf !== 0) cancelAnimationFrame(raf);
    raf = 0;
  }

  function holdLoop() {
    held = true;
    stopLoop();
  }

  document.addEventListener("visibilitychange", () => {
    hidden = document.hidden;
    if (hidden) {
      stopLoop();
      onHidden?.();
    } else {
      onVisible?.();
    }
  });

  return {
    applySize,
    startLoop,
    stopLoop,
    holdLoop,
    isHeld() {
      return held;
    },
    isMobile() {
      return isMobile;
    },
    isHidden() {
      return hidden;
    },
    isLooping() {
      return looping;
    },
    getDpr() {
      return dpr;
    },
    getFps() {
      return fps;
    },
    getQualityFloor() {
      return qualityFloor;
    },
    setOnFrame(fn: (now: number) => void) {
      onFrame = fn;
    },
    setVisibilityHandlers(hiddenFn: () => void, visibleFn: () => void) {
      onHidden = hiddenFn;
      onVisible = visibleFn;
    },
  };
}
