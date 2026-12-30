import { formatTime } from "../core/config";

export type OverlayHandlers = {
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
};

export function createOverlay(root: HTMLElement, handlers: OverlayHandlers) {
  root.innerHTML = `
    <section class="screen interactive" data-screen="title">
      <p class="kicker">Liefer-Arcade</p>
      <h1>Grand Theft Schlitten</h1>
      <p class="tagline">Ratter durch die Schneestadt, wirf Geschenke in leuchtende Zonen, und komm vor dem Countdown nach Hause.</p>
      <p class="high-score">Rekord <span data-highscore>0</span></p>
      <button class="btn" type="button" data-action="start">Losfahren</button>
      <p class="hint">PC: WASD oder Pfeile · Handy: tippen lenkt 30°, drei Tipps = 90°. Beide Seiten zum Bremsen</p>
    </section>
    <div class="hud" data-hud>
      <div class="hud-card">
        <span class="hud-label">Zeit</span>
        <span class="hud-value" data-time>3:00</span>
      </div>
      <button class="btn btn-pause" type="button" data-action="pause">Pause</button>
      <div class="hud-card">
        <span class="hud-label">Punkte</span>
        <span class="hud-value" data-score>0</span>
      </div>
    </div>
    <div class="combo" data-combo hidden>×1</div>
    <div class="toast" data-toast hidden></div>
    <div class="nav" data-nav hidden>
      <div class="nav-compass">
        <div class="arrow-slot">
          <svg class="arrow" viewBox="0 0 64 64" aria-hidden="true">
            <polygon points="32,2 58,58 32,44 6,58" stroke="#1a1020" stroke-width="4" stroke-linejoin="round" />
          </svg>
        </div>
        <span class="nav-label">Ziel</span>
        <span data-dist>0 m</span>
      </div>
    </div>
    <div class="edge" data-edge hidden>
      <svg class="edge-arrow" viewBox="0 0 64 64" aria-hidden="true">
        <polygon points="32,2 58,58 32,44 6,58" stroke="#1a1020" stroke-width="4" stroke-linejoin="round" />
      </svg>
    </div>
    <div class="touch-hints" data-touch hidden>
      <div class="touch-half left"><span>◀ Lenken</span></div>
      <div class="touch-half right"><span>Lenken ▶</span></div>
      <p class="touch-brake">beide Hälften = Bremse</p>
    </div>
    <section class="screen interactive" data-screen="paused">
      <article class="card">
        <h1>Pause</h1>
        <p>Die Zeit steht. Tippe, um weiterzufahren.</p>
        <button class="btn" type="button" data-action="resume">Weiter</button>
      </article>
    </section>
    <section class="screen interactive" data-screen="result">
      <article class="card">
        <h1 data-result-title>Zeit abgelaufen</h1>
        <p class="result-score" data-result-score>0 Punkte</p>
        <p data-result-best></p>
        <p data-result-runs></p>
        <button class="btn" type="button" data-action="restart">Nochmal</button>
      </article>
    </section>
  `;

  const screens = {
    title: root.querySelector('[data-screen="title"]') as HTMLElement,
    paused: root.querySelector('[data-screen="paused"]') as HTMLElement,
    result: root.querySelector('[data-screen="result"]') as HTMLElement,
  };
  const hud = root.querySelector("[data-hud]") as HTMLElement;
  const comboEl = root.querySelector("[data-combo]") as HTMLElement;
  const toastEl = root.querySelector("[data-toast]") as HTMLElement;
  const nav = root.querySelector("[data-nav]") as HTMLElement;
  const arrow = root.querySelector(".arrow") as HTMLElement;
  const distEl = root.querySelector("[data-dist]") as HTMLElement;
  const edge = root.querySelector("[data-edge]") as HTMLElement;
  const edgeArrow = root.querySelector(".edge-arrow") as HTMLElement;
  const timeEl = root.querySelector("[data-time]") as HTMLElement;
  const scoreEl = root.querySelector("[data-score]") as HTMLElement;
  const highEl = root.querySelector("[data-highscore]") as HTMLElement;
  const resultTitle = root.querySelector("[data-result-title]") as HTMLElement;
  const resultScore = root.querySelector("[data-result-score]") as HTMLElement;
  const resultBest = root.querySelector("[data-result-best]") as HTMLElement;
  const resultRuns = root.querySelector("[data-result-runs]") as HTMLElement;
  const touchEl = root.querySelector("[data-touch]") as HTMLElement;

  let lastTime = "";
  let lastScore = "";
  let lastCombo = -1;
  let toastTimer = 0;
  let touchTimer = 0;

  function show(name: "title" | "paused" | "result" | "playing") {
    for (const screen of Object.values(screens)) screen.classList.remove("active");
    const playing = name === "playing";
    hud.classList.toggle("active", playing);
    nav.hidden = !playing;
    if (!playing) {
      comboEl.hidden = true;
      touchEl.hidden = true;
      edge.hidden = true;
      window.clearTimeout(touchTimer);
    }
    if (name !== "playing") screens[name].classList.add("active");
  }

  root.querySelector('[data-action="start"]')!.addEventListener("click", handlers.onStart);
  root.querySelector('[data-action="pause"]')!.addEventListener("click", handlers.onPause);
  root.querySelector('[data-action="resume"]')!.addEventListener("click", handlers.onResume);
  root.querySelector('[data-action="restart"]')!.addEventListener("click", handlers.onRestart);

  return {
    showTitle(highScore: number) {
      highEl.textContent = String(highScore);
      show("title");
    },
    showPlaying(opts?: { touch?: boolean }) {
      show("playing");
      if (opts?.touch) {
        touchEl.hidden = false;
        window.clearTimeout(touchTimer);
        touchTimer = window.setTimeout(() => {
          touchEl.hidden = true;
        }, 4500);
      } else {
        touchEl.hidden = true;
      }
    },
    showPaused() {
      show("paused");
    },
    showResult(opts: { score: number; best: number; newBest: boolean; deliveries: number }) {
      resultTitle.textContent = opts.newBest ? "Neuer Rekord!" : "Zeit abgelaufen";
      resultScore.textContent = `${opts.score} Punkte`;
      resultBest.textContent = opts.newBest ? `Rekord ${opts.best}` : `Bester Lauf ${opts.best}`;
      resultRuns.textContent = `${opts.deliveries} Zustellung${opts.deliveries === 1 ? "" : "en"}`;
      show("result");
    },
    setHud(timeLeft: number, score: number, combo: number) {
      const t = formatTime(timeLeft);
      if (t !== lastTime) {
        timeEl.textContent = t;
        lastTime = t;
      }
      const s = String(score);
      if (s !== lastScore) {
        scoreEl.textContent = s;
        lastScore = s;
      }
      if (combo !== lastCombo) {
        comboEl.textContent = `×${combo}`;
        comboEl.classList.toggle("hot", combo > 1);
        comboEl.hidden = combo <= 1;
        lastCombo = combo;
      }
    },
    setArrow(deg: number, meters: number, visible: boolean) {
      nav.hidden = !visible;
      if (!visible) {
        edge.hidden = true;
        return;
      }
      arrow.style.setProperty("--dir", `${deg}deg`);
      arrow.classList.toggle("near", meters < 14);
      const a = ((deg % 360) + 360) % 360;
      arrow.classList.toggle("behind", a > 120 && a < 240);
      distEl.textContent = `${Math.max(0, Math.round(meters))} m`;
    },
    setEdge(visible: boolean, x01: number, y01: number, deg: number) {
      edge.hidden = !visible;
      if (!visible) return;
      edge.style.left = `${x01 * 100}%`;
      edge.style.top = `${y01 * 100}%`;
      edgeArrow.style.setProperty("--dir", `${deg}deg`);
    },
    toast(text: string) {
      toastEl.hidden = false;
      toastEl.textContent = text;
      toastEl.classList.remove("pop");
      void toastEl.offsetWidth;
      toastEl.classList.add("pop");
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        toastEl.hidden = true;
      }, 900);
    },
  };
}
