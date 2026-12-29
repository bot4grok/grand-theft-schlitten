import { describe, expect, it } from "vitest";
import {
  DESKTOP_MAX_DPR,
  MIN_QUALITY_DPR,
  MOBILE_MAX_DPR,
  MOBILE_MAX_PIXELS,
  capPixelRatio,
  detectMobile,
  nextQualityFloor,
  shouldSkipFrame,
} from "../src/render/performance";

describe("performance caps", () => {
  it("caps mobile pixel ratio at 1.5 and desktop at 2", () => {
    expect(
      capPixelRatio({
        cssWidth: 400,
        cssHeight: 800,
        devicePixelRatio: 3,
        isMobile: true,
        qualityFloor: MOBILE_MAX_DPR,
      }),
    ).toBe(MOBILE_MAX_DPR);
    expect(
      capPixelRatio({
        cssWidth: 1920,
        cssHeight: 1080,
        devicePixelRatio: 3,
        isMobile: false,
        qualityFloor: DESKTOP_MAX_DPR,
      }),
    ).toBe(DESKTOP_MAX_DPR);
  });

  it("keeps the mobile framebuffer at or under 1.2 million pixels", () => {
    const dpr = capPixelRatio({
      cssWidth: 1400,
      cssHeight: 900,
      devicePixelRatio: 3,
      isMobile: true,
      qualityFloor: MOBILE_MAX_DPR,
    });
    expect(1400 * 900 * dpr * dpr).toBeLessThanOrEqual(MOBILE_MAX_PIXELS + 1);
  });

  it("lowers quality after three seconds under 25 FPS and never raises it", () => {
    const dropped = nextQualityFloor(1.5, 20, 0, 3000);
    expect(dropped.floor).toBe(1.25);
    const stillLow = nextQualityFloor(dropped.floor, 18, 0, 3000);
    expect(stillLow.floor).toBe(1);
    const recovered = nextQualityFloor(stillLow.floor, 60, 0, 500);
    expect(recovered.floor).toBe(MIN_QUALITY_DPR);
  });

  it("skips frames while the page is hidden or the fps cap has not elapsed", () => {
    expect(shouldSkipFrame(true, 100, 16)).toBe(true);
    expect(shouldSkipFrame(false, 5, 33.3)).toBe(true);
    expect(shouldSkipFrame(false, 40, 33.3)).toBe(false);
  });

  it("treats coarse pointers and mobile user agents as phones", () => {
    expect(detectMobile("Mozilla/5.0", true)).toBe(true);
    expect(detectMobile("Mozilla/5.0 (iPhone; CPU iPhone OS 16_0)", false)).toBe(true);
    expect(detectMobile("Mozilla/5.0 (Windows NT 10.0)", false)).toBe(false);
  });
});
