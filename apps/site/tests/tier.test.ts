import { describe, expect, it } from "vitest";
import { pickTier, resolveTier } from "../src/lib/frames/tier";
import type { FrameManifest } from "../src/lib/frames/manifest";

describe("pickTier (item: a phone in landscape was served the 1920px frames)", () => {
  it("uses the light frames whenever the SHORT side is a phone/tablet size, in either orientation", () => {
    expect(pickTier(390, 844)).toBe("mobile");
    expect(pickTier(844, 390)).toBe("mobile"); // celular deitado
    expect(pickTier(768, 1024)).toBe("mobile");
    expect(pickTier(1024, 768)).toBe("mobile");
  });

  it("uses the full frames on desktop-sized screens", () => {
    expect(pickTier(1440, 900)).toBe("desktop");
    expect(pickTier(1920, 1080)).toBe("desktop");
    expect(pickTier(1280, 800)).toBe("desktop");
  });
});

describe("pickTier with a portrait mobile video (v1: vertical on phones, landscape on desktop)", () => {
  const verticalMobile: FrameManifest["tiers"] = { desktop: { width: 1920, height: 1072 }, mobile: { width: 720, height: 1280 } };
  const landscapeMobile: FrameManifest["tiers"] = { desktop: { width: 1920, height: 1080 }, mobile: { width: 960, height: 540 } };

  it("gives the vertical video only to screens held upright", () => {
    expect(pickTier(390, 844, verticalMobile)).toBe("mobile");
    expect(pickTier(360, 800, verticalMobile)).toBe("mobile");
    expect(pickTier(768, 1024, verticalMobile)).toBe("mobile"); // tablet em pé
  });

  it("keeps the landscape video on a short desktop window (the bug: 1280x720 got the vertical one)", () => {
    expect(pickTier(1280, 720, verticalMobile)).toBe("desktop");
    expect(pickTier(1440, 740, verticalMobile)).toBe("desktop");
    expect(pickTier(1024, 768, verticalMobile)).toBe("desktop"); // tablet deitado
    expect(pickTier(844, 390, verticalMobile)).toBe("desktop"); // celular deitado: vídeo horizontal
  });

  it("keeps the desktop frames on big screens", () => {
    expect(pickTier(1440, 900, verticalMobile)).toBe("desktop");
    expect(pickTier(900, 1400, verticalMobile)).toBe("desktop"); // monitor em pé grande
  });

  it("leaves a landscape mobile video (v2) on the old short-side rule", () => {
    expect(pickTier(390, 844, landscapeMobile)).toBe("mobile");
    expect(pickTier(844, 390, landscapeMobile)).toBe("mobile");
    expect(pickTier(1280, 720, landscapeMobile)).toBe("mobile");
    expect(pickTier(1440, 900, landscapeMobile)).toBe("desktop");
  });
});

describe("hero poster follows the same rule as the frames", () => {
  it("serves the vertical poster only to upright screens", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../src/components/HeroStage.tsx", import.meta.url), "utf8");
    expect(src).toContain('media="(max-width: 768px) and (orientation: portrait)"');
    expect(src).not.toContain('media="(max-width: 768px)"');
  });
});

describe("resolveTier (the lite perf mode forces the mobile frames)", () => {
  const vertical: FrameManifest["tiers"] = { desktop: { width: 1920, height: 1072 }, mobile: { width: 720, height: 1280 } };
  const landscape: FrameManifest["tiers"] = { desktop: { width: 1920, height: 1080 }, mobile: { width: 960, height: 540 } };

  it("does not swap a desktop for the vertical video when the device slows down", () => {
    expect(resolveTier("desktop", "mobile", vertical)).toBe("desktop");
  });

  it("still lightens a landscape mobile video (v2) and a phone", () => {
    expect(resolveTier("desktop", "mobile", landscape)).toBe("mobile");
    expect(resolveTier("mobile", "mobile", vertical)).toBe("mobile");
  });

  it("keeps the picked tier when nothing is forced", () => {
    expect(resolveTier("desktop", null, vertical)).toBe("desktop");
    expect(resolveTier("mobile", null, vertical)).toBe("mobile");
  });
});
