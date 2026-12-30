import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { Color, DirectionalLight, Fog, HemisphereLight } from "three";
import type { KenneyKit } from "../assets/kenney";
import { createSfx } from "../audio/sfx";
import { createInput, type DriveInput } from "../input/input";
import { createJob } from "../jobs/registry";
import type { JobContext, JobModule } from "../jobs/types";
import { applyAspect, snapChaseCamera, updateChaseCamera } from "../render/chase-camera";
import { createFx } from "../render/fx";
import type { createPerformance } from "../render/performance";
import { FOG_COLOR } from "../render/renderer";
import { loadHighScore, saveHighScore } from "../save/highscore";
import { addTownView, setInstanceTipped, type TownView } from "../town/build-meshes";
import { createRoadArrows, projectView } from "../render/guidance";
import { edgeFromView, screenArrowDeg } from "../render/nav";
import { asWorld, generateTown, type Town } from "../town/generate";
import { houseNode, nearestNode, nextWaypoint, shortestPath } from "../town/route";
import type { createOverlay } from "../ui/overlay";
import { createCar, type CarState } from "../vehicle/car";
import { updateCar } from "../vehicle/car";
import { createCarView } from "../vehicle/car-view";
import { CAMERA_FAR, FOG_FAR, FOG_NEAR, wrapAngle } from "./config";
import { createFsm } from "./fsm";
import { createRng, freshSeed, type Rng } from "./random";
import { applyCrash, applyDelivery, createScoreState, tickTimer, type ScoreState } from "./scoring";

export const FIXED_DT = 1 / 60;
export const MAX_STEPS = 4;

type Performance = ReturnType<typeof createPerformance>;
type Overlay = ReturnType<typeof createOverlay>;
type Composer = { render: () => void; setSize: (w: number, h: number) => void };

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

type Tip = { id: string; x: number; z: number; yaw: number; t: number };

export function createShell(opts: {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  overlay: Overlay;
  perf: Performance;
  input: ReturnType<typeof createInput>;
  composer?: Composer;
  seed?: number | null;
  kit?: KenneyKit;
  onRendered?: () => void;
}) {
  const { renderer, scene, camera, overlay, perf, input } = opts;
  const fsm = createFsm();
  const sfx = createSfx();
  let rng: Rng = createRng(1);
  let town: Town | null = null;
  let view: TownView | null = null;
  let car: CarState | null = null;
  let carView: ReturnType<typeof createCarView> | null = null;
  let job: JobModule | null = null;
  let score: ScoreState = createScoreState();
  let fx: ReturnType<typeof createFx> | null = null;
  let lastTime = 0;
  let accumulator = 0;
  let simTime = 0;
  let lastDeliveryAt: number | null = null;
  let tips: Tip[] = [];
  let titleAngle = 0;
  let previousHouse: number | null = null;
  const roads = createRoadArrows(scene);

  scene.background = new Color(FOG_COLOR);
  scene.fog = new Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);
  const hemi = new HemisphereLight(0xc8d6ff, 0x4a3020, 0.98);
  scene.add(hemi);
  const sun = new DirectionalLight(0xffc090, 1.38);
  sun.position.set(32, 26, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 220;
  sun.shadow.camera.left = -90;
  sun.shadow.camera.right = 90;
  sun.shadow.camera.top = 90;
  sun.shadow.camera.bottom = -90;
  sun.shadow.bias = -0.0007;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  function render() {
    if (opts.composer) opts.composer.render();
    else renderer.render(scene, camera);
    opts.onRendered?.();
  }

  function jobCtx(): JobContext {
    return {
      town: town!,
      playSfx: (name) => sfx.play(name),
      celebrate: (_kind, x, y, z) => {
        fx?.burstPuff(x, y, z);
        fx?.doorGlow(x, y, z);
      },
      fail: () => {},
      complete: () => {
        if (!job || !score) return;
        const gap = lastDeliveryAt === null ? null : simTime - lastDeliveryAt;
        const result = applyDelivery(score, job.pathLength(), gap);
        lastDeliveryAt = simTime;
        previousHouse = job.houseId();
        overlay.toast(result.fast ? `Schnell! +${result.timeBonus}s  +${result.points}` : `+${result.timeBonus}s  +${result.points}`);
        job.dispose();
        job = createJob(scene, previousHouse);
        job.start(jobCtx(), rng);
      },
    };
  }

  function disposeRound() {
    job?.dispose();
    job = null;
    carView?.dispose();
    carView = null;
    view?.dispose();
    view = null;
    fx?.dispose();
    fx = null;
    town = null;
    car = null;
    tips = [];
  }

  function showTitleTown() {
    disposeRound();
    rng = createRng(opts.seed ?? 20261229);
    town = generateTown(rng.seed);
    view = addTownView(scene, town, opts.kit);
    fx = createFx(scene, view.chimneys);
    overlay.showTitle(loadHighScore());
    titleAngle = 0;
    render();
  }

  function beginRound() {
    disposeRound();
    rng = createRng(opts.seed ?? freshSeed());
    town = generateTown(rng.seed);
    view = addTownView(scene, town, opts.kit);
    fx = createFx(scene, view.chimneys);
    car = createCar(town.spawn.x, town.spawn.z, town.spawn.heading);
    carView = createCarView(scene, opts.kit);
    carView.sync(car);
    snapChaseCamera(camera, car, town.walls);
    score = createScoreState();
    lastDeliveryAt = null;
    simTime = 0;
    previousHouse = null;
    job = createJob(scene, null);
    job.start(jobCtx(), rng);
    overlay.showPlaying({ touch: perf.isMobile() });
    overlay.setHud(score.timeLeft, score.score, score.combo);
    lastTime = 0;
    accumulator = 0;
    perf.startLoop();
  }

  function endRound() {
    if (fsm.getState() !== "playing") return;
    perf.stopLoop();
    sfx.play("over");
    const previous = loadHighScore();
    const best = saveHighScore(score.score);
    fsm.send({ type: "END" });
    overlay.showResult({
      score: score.score,
      best,
      newBest: score.score > previous,
      deliveries: score.deliveries,
    });
    render();
  }

  function step(dt: number) {
    if (!car || !town || !view) return;
    input.tick(performance.now() / 1000);
    const touch = perf.isMobile() || input.isTouching();
    const drive: DriveInput = input.sample(touch);
    const hit = updateCar(car, dt, drive, asWorld(town));
    for (const ob of hit.obstacles) {
      const penalty = applyCrash(score, ob.kind, ob.id);
      if (penalty > 0) {
        ob.live = false;
        sfx.play("crash");
        overlay.toast(ob.kind === "snowman" ? `−${penalty}s Schneemann` : `−${penalty}s Zaun`);
        const x = (ob.aabb.minX + ob.aabb.maxX) / 2;
        const z = (ob.aabb.minZ + ob.aabb.maxZ) / 2;
        if (ob.kind === "snowman") fx?.shatterSnowman(x, z, car.heading);
        const yaw = ob.aabb.maxZ - ob.aabb.minZ > ob.aabb.maxX - ob.aabb.minX ? 0 : Math.PI / 2;
        tips.push({ id: ob.id, x, z, yaw, t: ob.kind === "snowman" ? 2 : 0 });
      }
    }
    for (const tip of tips) {
      tip.t += dt;
      const rec = view.obstacleIndex.get(tip.id);
      if (!rec) continue;
      const tilt = Math.min(1, tip.t / 0.45) * (Math.PI / 2);
      const sink = Math.max(0, tip.t - 0.45) * 1.4;
      setInstanceTipped(rec.mesh, rec.index, tip.x, tip.z, tip.yaw, tilt, -sink);
    }
    job?.update(dt, car);
    carView?.sync(car);
    tickTimer(score, dt, false);
    simTime += dt;
    if (score.ended) endRound();
  }

  function updateArrow() {
    if (!car || !town || !job || fsm.getState() !== "playing") {
      overlay.setArrow(0, 0, false);
      overlay.setEdge(false, 0, 0, 0);
      roads.sync(0, 0, 0, 0, 0, false);
      return;
    }
    const target = job.target();
    const from = nearestNode(town, car.x, car.z);
    let path = shortestPath(town, from, nearestNode(town, target.x, target.z));
    if (job.houseId() !== null) {
      const h = town.houses.find((x) => x.id === job!.houseId());
      if (h) path = shortestPath(town, from, houseNode(town, h));
    }
    const wp = nextWaypoint(path, car.x, car.z) ?? target;
    const dist = Math.hypot(target.x - car.x, target.z - car.z);
    const deg = screenArrowDeg(car.heading, target.x - car.x, target.z - car.z);
    overlay.setArrow(deg, dist, true);
    job.update(0, car);

    const view = projectView(camera, target.x, 3.2, target.z);
    const edge = edgeFromView(view.vx, view.vy, view.vz);
    if (edge) overlay.setEdge(true, edge.x, edge.y, edge.deg);
    else overlay.setEdge(false, 0, 0, 0);

    const turn = Math.abs(wrapAngle(Math.atan2(wp.x - car.x, wp.z - car.z) - car.heading));
    roads.sync(car.x, car.z, car.heading, wp.x, wp.z, dist > 12 && turn < 2.05);
  }

  function framePlaying(dt: number) {
    accumulator = advanceSimulation(accumulator + dt, step);
    if (car && town) updateChaseCamera(camera, car, town.walls, dt);
    carView?.sync(car!);
    overlay.setHud(score.timeLeft, score.score, score.combo);
    updateArrow();
  }

  function frameTitle(dt: number) {
    titleAngle += dt * 0.12;
    camera.position.set(Math.sin(titleAngle) * 52, 28, Math.cos(titleAngle) * 52);
    camera.lookAt(0, 2, 0);
    camera.far = CAMERA_FAR;
    camera.updateProjectionMatrix();
  }

  perf.setOnFrame((now) => {
    if (lastTime === 0) lastTime = now;
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    const state = fsm.getState();
    if (state === "playing") framePlaying(dt);
    else if (state === "title") frameTitle(dt);
    else if (state === "result") frameTitle(dt * 0.35);
    fx?.update(dt, state === "playing" ? car : null, camera);
    if (view) fx?.pulseLights(view.lights, now / 1000);
    render();
  });

  perf.setVisibilityHandlers(
    () => {
      sfx.suspend();
      if (fsm.getState() === "playing") {
        fsm.send({ type: "PAUSE" });
        overlay.showPaused();
        lastTime = 0;
        perf.stopLoop();
        render();
      }
    },
    () => {
      lastTime = 0;
      if (fsm.getState() === "paused" || perf.isHeld()) {
        render();
        return;
      }
      if (!perf.isLooping()) perf.startLoop();
    },
  );

  return {
    boot() {
      showTitleTown();
      lastTime = 0;
      perf.startLoop();
    },
    start() {
      if (fsm.getState() !== "title") return;
      sfx.unlock();
      sfx.play("start");
      fsm.send({ type: "START" });
      beginRound();
    },
    pause() {
      if (fsm.getState() !== "playing") return;
      fsm.send({ type: "PAUSE" });
      overlay.showPaused();
      lastTime = 0;
      perf.stopLoop();
      render();
    },
    resume() {
      if (fsm.getState() !== "paused") return;
      sfx.unlock();
      fsm.send({ type: "RESUME" });
      overlay.showPlaying({ touch: perf.isMobile() });
      lastTime = 0;
      accumulator = 0;
      perf.startLoop();
    },
    restart() {
      if (fsm.getState() !== "result") return;
      fsm.send({ type: "RESTART" });
      showTitleTown();
      lastTime = 0;
      perf.startLoop();
    },
    layout(width: number, height: number) {
      applyAspect(camera, width, height);
      opts.composer?.setSize(width, height);
      input.setWidth(width);
    },
    requestRender() {
      if (!perf.isLooping()) render();
    },
    getState() {
      return fsm.getState();
    },
    getSeed() {
      return rng.seed;
    },
    getCar() {
      return car;
    },
    getTown() {
      return town;
    },
    getJob() {
      return job;
    },
    qaPose(x: number, z: number, heading: number, speed: number) {
      if (!car || !town) return;
      car.x = x;
      car.z = z;
      car.heading = heading;
      car.speed = speed;
      car.vx = Math.sin(heading) * speed;
      car.vz = Math.cos(heading) * speed;
      car.steer = 0;
      car.queuedDeg = 0;
      car.shake = 0;
      snapChaseCamera(camera, car, town.walls);
      carView?.sync(car);
      updateArrow();
      render();
    },
    qaStep(n: number) {
      for (let i = 0; i < n; i++) {
        step(FIXED_DT);
        if (car && town) updateChaseCamera(camera, car, town.walls, FIXED_DT);
        fx?.update(FIXED_DT, fsm.getState() === "playing" ? car : null, camera);
        if (view) fx?.pulseLights(view.lights, simTime);
      }
      if (car) {
        carView?.sync(car);
        overlay.setHud(score.timeLeft, score.score, score.combo);
        updateArrow();
      }
      render();
    },
    endRound,
  };
}
