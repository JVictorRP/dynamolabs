import { describe, expect, it } from "vitest";
import { HERO_TIMELINE as T } from "../src/lib/choreo/hero-timeline";
import { breather, heroScrim, logosScrim, s2Scrim } from "../src/lib/choreo/scrims";

describe("heroScrim (darkens behind the hero block, then leaves with it)", () => {
  it("is full until the hero starts to leave and gone when it has left", () => {
    expect(heroScrim(0)).toBe(1);
    expect(heroScrim(T.heroOut[0])).toBe(1);
    expect(heroScrim((T.heroOut[0] + T.heroOut[1]) / 2)).toBeCloseTo(0.5, 6);
    expect(heroScrim(T.heroOut[1])).toBe(0);
    expect(heroScrim(0.9)).toBe(0);
  });
});

describe("logosScrim (veil over the whole frame while the clients strip is on screen)", () => {
  it("is 0 before and after the strip, and 1 while it holds", () => {
    expect(logosScrim(0.1)).toBe(0);
    expect(logosScrim((T.logosIn[0] + T.logosIn[1]) / 2)).toBeCloseTo(0.5, 6);
    expect(logosScrim(0.5)).toBe(1);
    expect(logosScrim((T.logosOut[0] + T.logosOut[1]) / 2)).toBeCloseTo(0.5, 6);
    expect(logosScrim(T.logosOut[1])).toBe(0);
    expect(logosScrim(0.9)).toBe(0);
  });
});

describe("s2Scrim (darkens the right side while the flow section is on screen)", () => {
  it("ramps in as the section 3 title starts and holds until the end of the stage", () => {
    expect(s2Scrim(T.s2Title[0] - 0.04)).toBe(0);
    expect(s2Scrim(T.s2Title[0] + 0.02)).toBeCloseTo(0.5, 6);
    expect(s2Scrim(T.s2Title[0] + 0.08)).toBe(1);
    expect(s2Scrim(0.9)).toBe(1);
    expect(s2Scrim(1)).toBe(1);
  });
});

describe("breather (the frame darkens to black at the end, as the chat card slides over it)", () => {
  it("is 0 until it starts, half-way in the middle and 1 at the end", () => {
    expect(breather(T.breather[0])).toBe(0);
    expect(breather((T.breather[0] + T.breather[1]) / 2)).toBeCloseTo(0.5, 6);
    expect(breather(1)).toBe(1);
  });
});
