/**
 * seasonsViewGeometry.test.ts
 *
 * Checks that the Seasons pictures lean the axis the way the solar formulas say.
 */

import { Vector2, Vector3 } from "scenerystack/dot";
import { describe, expect, it } from "vitest";
import { raDecToVector3 } from "../src/common/SkyCoordinates.js";
import { SkyProjection } from "../src/common/SkyProjection.js";
import { sunDeclinationDeg, sunRightAscensionHours } from "../src/common/SunPosition.js";
import {
  ORBIT_AXIS_ROTATION,
  orbitPosition,
  sideViewFrameMatrix,
  sunArrowLength,
  sunLongitudeFromOrbitPoint,
} from "../src/seasons/view/seasonsViewGeometry.js";

const FORESHORTEN = 0.42;

describe("orbit view", () => {
  // Screen direction of the north end of the axis (−y is up).
  const axis = new Vector2(0, -1).rotated(ORBIT_AXIS_ROTATION);

  it("leans the north pole toward the Sun exactly when the Sun is north of the equator", () => {
    for (let lambda = 0; lambda < 360; lambda += 15) {
      // Undo the foreshortening, then compare the lean in the plane of the orbit (horizontal here).
      const towardSun = orbitPosition(lambda, 1, 1).negated();
      expect(axis.x * towardSun.x).toBeCloseTo(Math.sin(ORBIT_AXIS_ROTATION) * Math.sin((lambda * Math.PI) / 180), 10);
    }
  });

  it("puts Earth left in June and right in December", () => {
    expect(orbitPosition(90, 100, FORESHORTEN).x).toBeCloseTo(-100, 10);
    expect(orbitPosition(270, 100, FORESHORTEN).x).toBeCloseTo(100, 10);
  });

  it("recovers the longitude from a point on the orbit", () => {
    for (let lambda = 5; lambda < 360; lambda += 10) {
      expect(sunLongitudeFromOrbitPoint(orbitPosition(lambda, 172, FORESHORTEN), FORESHORTEN)).toBeCloseTo(lambda, 8);
    }
  });
});

describe("side view", () => {
  it("puts the Sun at the right limb and leans the pole toward it by the declination", () => {
    const r = 80;
    for (let lambda = 0; lambda < 360; lambda += 15) {
      const dec = sunDeclinationDeg(lambda);
      const ra = sunRightAscensionHours(lambda);
      const projection = new SkyProjection({ center: Vector2.ZERO, radius: r });
      projection.frameMatrixProperty.value = sideViewFrameMatrix(ra, dec);

      const sun = projection.projectWithDepth(raDecToVector3(ra, dec));
      expect(sun.point.x).toBeCloseTo(r, 8);
      expect(sun.point.y).toBeCloseTo(0, 8);

      const pole = projection.projectWithDepth(new Vector3(0, 0, 1));
      const tilt = (dec * Math.PI) / 180;
      expect(pole.point.x).toBeCloseTo(r * Math.sin(tilt), 8);
      expect(pole.point.y).toBeCloseTo(-r * Math.cos(tilt), 8);
      expect(pole.depth).toBeCloseTo(0, 8);

      // A mirrored frame would swap east and west on the globe.
      expect(projection.frameMatrixProperty.value.determinant).toBeCloseTo(1, 10);
      projection.dispose();
    }
  });
});

describe("sunArrowLength", () => {
  it("stops at the Sun's disc and vanishes when the Sun covers Earth", () => {
    expect(sunArrowLength(150, 8, 93)).toBe(93);
    expect(sunArrowLength(50, 8, 93)).toBe(42);
    expect(sunArrowLength(5, 8, 93)).toBe(0);
  });
});
