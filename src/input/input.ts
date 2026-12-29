import { IMPULSE_DEG, TAP_DELAY } from "../core/config";

export type DriveInput = {
  throttle: number;
  steer: number;
  turnImpulse: number;
  cancelTurns: boolean;
  brake: boolean;
};

export function emptyInput(): DriveInput {
  return { throttle: 0, steer: 0, turnImpulse: 0, cancelTurns: false, brake: false };
}

type Half = "left" | "right";

type Pointer = { id: number; half: Half };

export function createInput() {
  const keys = new Set<string>();
  const pointers: Pointer[] = [];
  let pending: { half: Half; start: number } | null = null;
  let awaitingRelease = false;
  let impulse = 0;
  let cancelTurns = false;
  let width = 1;

  function halfOf(x: number): Half {
    return x < width * 0.5 ? "left" : "right";
  }

  function held(half: Half): boolean {
    return pointers.some((p) => p.half === half);
  }

  function bothHeld(): boolean {
    return held("left") && held("right");
  }

  function noneHeld(): boolean {
    return pointers.length === 0;
  }

  function fire(half: Half) {
    impulse += half === "left" ? IMPULSE_DEG : -IMPULSE_DEG;
    pending = null;
  }

  function beginBrake() {
    cancelTurns = true;
    awaitingRelease = true;
    pending = null;
  }

  function sampleKeyboard(): DriveInput {
    const up = keys.has("ArrowUp") || keys.has("KeyW");
    const down = keys.has("ArrowDown") || keys.has("KeyS");
    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    let throttle = 0;
    if (up && !down) throttle = 1;
    else if (down && !up) throttle = -1;
    let steer = 0;
    if (left && !right) steer = -1;
    else if (right && !left) steer = 1;
    return { throttle, steer, turnImpulse: 0, cancelTurns: false, brake: false };
  }

  return {
    setWidth(next: number) {
      width = Math.max(1, next);
    },
    keyDown(code: string) {
      keys.add(code);
    },
    keyUp(code: string) {
      keys.delete(code);
    },
    blur() {
      keys.clear();
      pointers.length = 0;
      pending = null;
      awaitingRelease = false;
    },
    pointerDown(id: number, x: number, now: number) {
      const half = halfOf(x);
      if (pointers.some((p) => p.id === id)) return;
      pointers.push({ id, half });
      if (bothHeld()) {
        beginBrake();
        return;
      }
      if (awaitingRelease) return;
      if (!pending) pending = { half, start: now };
    },
    pointerMove(id: number, x: number) {
      const p = pointers.find((item) => item.id === id);
      if (!p) return;
      p.half = halfOf(x);
      if (bothHeld()) beginBrake();
    },
    pointerUp(id: number, now: number) {
      const idx = pointers.findIndex((p) => p.id === id);
      if (idx < 0) return;
      const gone = pointers[idx];
      pointers.splice(idx, 1);
      if (!gone) return;
      if (pending && pending.half === gone.half && !awaitingRelease) {
        fire(gone.half);
      }
      if (noneHeld()) awaitingRelease = false;
      void now;
    },
    tick(now: number) {
      if (pending && now - pending.start >= TAP_DELAY && !awaitingRelease) {
        if (bothHeld()) beginBrake();
        else fire(pending.half);
      }
    },
    sample(touch: boolean): DriveInput {
      const kb = sampleKeyboard();
      const braking = bothHeld();
      const out: DriveInput = {
        throttle: touch ? (braking ? 0 : 1) : kb.throttle,
        steer: touch ? 0 : kb.steer,
        turnImpulse: impulse,
        cancelTurns,
        brake: touch ? braking : false,
      };
      impulse = 0;
      cancelTurns = false;
      return out;
    },
    isTouching() {
      return pointers.length > 0;
    },
  };
}

export function attachInput(canvas: HTMLCanvasElement, input: ReturnType<typeof createInput>) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    input.keyDown(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => input.keyUp(e.code);
  const now = () => performance.now() / 1000;
  const onDown = (e: PointerEvent) => {
    input.setWidth(canvas.clientWidth);
    canvas.setPointerCapture(e.pointerId);
    input.pointerDown(e.pointerId, e.clientX, now());
  };
  const onMove = (e: PointerEvent) => input.pointerMove(e.pointerId, e.clientX);
  const onUp = (e: PointerEvent) => input.pointerUp(e.pointerId, now());

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", () => input.blur());
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerup", onUp);
    canvas.removeEventListener("pointercancel", onUp);
  };
}
