/**
 * skyMapGeometry.test.ts
 *
 * Checks that nothing on the flat sky map is drawn back across it at 0ʰ / 24ʰ.
 */

import { describe, expect, it } from "vitest";
import { ZODIAC_CONSTELLATIONS } from "../src/celestial/model/ZodiacConstellations.js";
import { greatCircleMapPoints, raToMapX, unwrapRaPair } from "../src/celestial/view/skyMapGeometry.js";
import {
  greatCircleDeclination,
  NORTH_GALACTIC_POLE_DEC_DEGREES,
  NORTH_GALACTIC_POLE_RA_HOURS,
} from "../src/common/SkyCoordinates.js";

const WIDTH = 430;
const HEIGHT = 300;

describe("great circles", () => {
  it.each([
    ["ecliptic", 18, 66.6],
    ["galactic equator", NORTH_GALACTIC_POLE_RA_HOURS, NORTH_GALACTIC_POLE_DEC_DEGREES],
  ])("run once from the right edge to the left edge: %s", (_name, poleRa, poleDec) => {
    const points = greatCircleMapPoints((ra) => greatCircleDeclination(ra, poleRa, poleDec), WIDTH, HEIGHT);
    expect(points[0]?.x).toBe(WIDTH);
    expect(points.at(-1)?.x).toBe(0);
    expect(points.at(-1)?.y).toBeCloseTo(points[0]?.y ?? Number.NaN, 8);
    for (let i = 1; i < points.length; i++) {
      const step = (points[i - 1]?.x ?? Number.NaN) - (points[i]?.x ?? Number.NaN);
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(WIDTH / 2);
    }
  });
});

describe("constellation lines", () => {
  it("are never wider than half the map", () => {
    for (const { stars, edges } of ZODIAC_CONSTELLATIONS) {
      for (const [i, j] of edges) {
        const [a, b] = unwrapRaPair(stars[i]?.raHours ?? Number.NaN, stars[j]?.raHours ?? Number.NaN);
        expect(Math.abs(raToMapX(a, WIDTH) - raToMapX(b, WIDTH))).toBeLessThan(WIDTH / 2);
      }
    }
  });

  it("overhang the right edge when they cross 0ʰ, in either order", () => {
    expect(unwrapRaPair(23.5, 0.5)).toEqual([-0.5, 0.5]);
    expect(unwrapRaPair(0.5, 23.5)).toEqual([0.5, -0.5]);
    expect(unwrapRaPair(3, 5)).toEqual([3, 5]);
  });
});
