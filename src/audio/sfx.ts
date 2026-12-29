import type { SfxName } from "../jobs/types";

function tone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gain = 0.08,
  delay = 0,
  slideTo?: number,
) {
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export function createSfx() {
  let ctx: AudioContext | null = null;

  return {
    unlock() {
      try {
        ctx ??= new AudioContext();
        if (ctx.state === "suspended") void ctx.resume();
      } catch {
        ctx = null;
      }
    },
    play(name: SfxName) {
      if (!ctx || ctx.state !== "running") return;
      if (name === "ok") {
        tone(ctx, 523, 0.1, "square", 0.07);
        tone(ctx, 659, 0.14, "square", 0.07, 0.07);
        tone(ctx, 784, 0.22, "triangle", 0.07, 0.14);
        tone(ctx, 1046, 0.16, "sine", 0.04, 0.2);
      } else if (name === "fail" || name === "crash") {
        tone(ctx, 160, 0.12, "sawtooth", 0.07, 0, 70);
        tone(ctx, 90, 0.22, "triangle", 0.06, 0.04, 40);
        tone(ctx, 55, 0.28, "square", 0.04, 0.08);
      } else if (name === "drop") {
        tone(ctx, 240, 0.12, "triangle", 0.07, 0, 420);
        tone(ctx, 180, 0.1, "sine", 0.04, 0.08);
      } else if (name === "start") {
        tone(ctx, 196, 0.12, "sawtooth", 0.04, 0, 140);
        tone(ctx, 392, 0.1, "square", 0.06, 0.08);
        tone(ctx, 523, 0.16, "square", 0.06, 0.18);
      } else {
        tone(ctx, 174, 0.18, "sawtooth", 0.07);
        tone(ctx, 130, 0.24, "sawtooth", 0.06, 0.1);
        tone(ctx, 98, 0.3, "triangle", 0.05, 0.2);
      }
    },
    suspend() {
      if (ctx?.state === "running") void ctx.suspend();
    },
  };
}
