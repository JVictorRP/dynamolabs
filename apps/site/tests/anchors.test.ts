import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ANCHOR_PROGRESS, stageAnchorY } from "../src/lib/choreo/anchors";
import { WAYPOINT_PROGRESS } from "../src/lib/choreo/waypoints";

describe("stageAnchorY (item: the Chatbot link landed on the first, black, frame of the stage)", () => {
  // Palco de 350svh em um viewport de 1000px: contêiner 4500, quadro sticky 1000, curso 3500.
  it("scrolls to the requested progress inside the stage, not to its top", () => {
    expect(stageAnchorY({ wrapperTop: 2000, wrapperHeight: 4500, stickyHeight: 1000 }, 0.5)).toBe(2000 + 0.5 * 3500);
    expect(stageAnchorY({ wrapperTop: 2000, wrapperHeight: 4500, stickyHeight: 1000 }, 0)).toBe(2000);
    expect(stageAnchorY({ wrapperTop: 2000, wrapperHeight: 4500, stickyHeight: 1000 }, 1)).toBe(2000 + 3500);
  });

  it("clamps the progress and survives a stage with no scroll range", () => {
    expect(stageAnchorY({ wrapperTop: 100, wrapperHeight: 4500, stickyHeight: 1000 }, 3)).toBe(100 + 3500);
    expect(stageAnchorY({ wrapperTop: 100, wrapperHeight: 1000, stickyHeight: 1000 }, 0.5)).toBe(100);
  });
});

describe("âncoras do menu (Serviços e Clientes)", () => {
  it("both land on the guided stop of the flow scene, where the logos strip is already in", () => {
    expect(ANCHOR_PROGRESS.servicos).toBe(WAYPOINT_PROGRESS["hero-s2"][1]);
    expect(ANCHOR_PROGRESS.clientes).toBe(WAYPOINT_PROGRESS["hero-s2"][1]);
  });

  it("exist as ids in the animated stage and in the static (no-motion) sections", () => {
    const hero = readFileSync("src/components/HeroStage.tsx", "utf8");
    const statics = readFileSync("src/components/StaticSections.tsx", "utf8");
    for (const id of ["servicos", "clientes"]) {
      expect(hero).toContain(`id="${id}"`);
      expect(statics).toMatch(new RegExp(`(id|anchor)="${id}"`));
    }
  });
});
