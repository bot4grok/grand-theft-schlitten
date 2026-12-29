import type { Scene } from "three";
import { createDeliveryJob } from "./delivery";
import type { JobModule } from "./types";

export function createJob(scene: Scene, previousHouseId: number | null): JobModule {
  return createDeliveryJob(scene, previousHouseId);
}
