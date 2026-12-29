import { describe, expect, it } from "vitest";
import { Scene } from "three";
import { generateTown } from "../src/town/generate";
import { addTownView } from "../src/town/build-meshes";
import { createCarView } from "../src/vehicle/car-view";

describe("round restart dispose", () => {
  it("removes town meshes from the scene so a new round does not stack geometry", () => {
    const scene = new Scene();
    const town = generateTown(3);
    const view = addTownView(scene, town);
    expect(scene.children).toContain(view.group);
    view.dispose();
    expect(scene.children).not.toContain(view.group);
  });

  it("removes the van after dispose", () => {
    const scene = new Scene();
    const van = createCarView(scene);
    expect(scene.children).toContain(van.root);
    van.dispose();
    expect(scene.children).not.toContain(van.root);
  });
});
