import { HIGHSCORE_KEY } from "../core/config";

export function loadHighScore(): number {
  try {
    const raw = localStorage.getItem(HIGHSCORE_KEY);
    const n = raw === null ? 0 : Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score: number): number {
  const best = Math.max(loadHighScore(), Math.max(0, Math.floor(score)));
  try {
    localStorage.setItem(HIGHSCORE_KEY, String(best));
  } catch {
    /* ignore quota / private mode */
  }
  return best;
}
