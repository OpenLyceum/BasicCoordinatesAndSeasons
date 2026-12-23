/**
 * SunPosition.ts
 *
 * Pure solar-position math for the Seasons screen — the heart of this sim's new
 * physics. One orbit = one year, with a fixed obliquity ε and no precession or
 * refraction. The Sun's longitude follows the date through the first-order
 * equation of centre, so the solstices and equinoxes fall on their usual dates. All angles are in degrees,
 * right ascension in hours; no scenery/model dependencies, so it is trivially
 * unit-testable (see tests/SunPosition.test.ts).
 *
 * Equations (doc/model.md; cross-checked against the decompiled NAAP
 * eclipticSimulator025 and UNL's sun-motion-simulator utils.js):
 *   - sin δ☉ = sin ε · sin λ☉
 *   - α☉ = atan2(sin λ☉ · cos ε, cos λ☉)
 *   - noon altitude h = 90° − |φ − δ☉|
 *   - λ☉ = m + 2e · (sin(m + M₀) − sin M₀), with m = 360° · (dayOfYear − MARCH_EQUINOX_DAY) / DAYS_PER_YEAR
 *     and M₀ the mean anomaly at the March equinox
 */

import { roundSymmetric } from "scenerystack/dot";
import { DAYS_PER_YEAR, OBLIQUITY_DEGREES } from "../BasicCoordinatesAndSeasonsConstants.js";
import { degToRad, normalizeDegrees, normalizeHours, radiansToHours, radToDeg } from "./SkyCoordinates.js";

/**
 * Day-of-year (non-leap, 1-based) of the March (vernal) equinox, where the Sun's
 * ecliptic longitude λ☉ = 0. March 20, the average over common years.
 * @internal Exported for unit tests; not part of the application API.
 */
export const MARCH_EQUINOX_DAY = 79.6;

/** Day-of-year of perihelion, when Earth moves fastest. January 3. */
const PERIHELION_DAY = 3.7;

/** Amplitude of the equation of centre, 2e in degrees, for eccentricity e = 0.0167. */
const EQUATION_OF_CENTER_DEGREES = radToDeg(2 * 0.0167);

/** Enough passes for {@link dayOfYearForEclipticLongitude} to reach double precision. */
const INVERSE_ITERATIONS = 12;

/** Non-leap-year month lengths; sums to 365. */
const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
const DAYS_PER_CALENDAR_YEAR = 365;

/** sin δ☉ = sin ε · sin λ☉. Returns the Sun's declination in degrees. */
export function sunDeclinationDeg(sunEclipticLongitudeDeg: number, obliquityDeg: number = OBLIQUITY_DEGREES): number {
  const sinDec = Math.sin(degToRad(obliquityDeg)) * Math.sin(degToRad(sunEclipticLongitudeDeg));
  return radToDeg(Math.asin(Math.max(-1, Math.min(1, sinDec))));
}

/**
 * α☉ = atan2(sin λ☉ · cos ε, cos λ☉), normalized to [0, 24) hours. 0 h at the
 * March equinox, 6 h at the June solstice, 12 h at September, 18 h at December.
 */
export function sunRightAscensionHours(
  sunEclipticLongitudeDeg: number,
  obliquityDeg: number = OBLIQUITY_DEGREES,
): number {
  const lambda = degToRad(sunEclipticLongitudeDeg);
  const raRad = Math.atan2(Math.sin(lambda) * Math.cos(degToRad(obliquityDeg)), Math.cos(lambda));
  return normalizeHours(radiansToHours(raRad));
}

/**
 * Noon Sun altitude h = 90° − |φ − δ☉| for an observer at latitude φ. Can be
 * negative (polar night). Matches the magnitude of NAAP's `90 − φ + δ`.
 */
export function noonSunAltitudeDeg(latitudeDeg: number, declinationDeg: number): number {
  return 90 - Math.abs(latitudeDeg - declinationDeg);
}

/** First-order equation of centre (°) at a mean angle past the March equinox, zero at the equinox itself. */
function equationOfCenterDeg(meanAngleDeg: number): number {
  const anomalyAtEquinox = (360 * (MARCH_EQUINOX_DAY - PERIHELION_DAY)) / DAYS_PER_YEAR;
  return (
    EQUATION_OF_CENTER_DEGREES *
    (Math.sin(degToRad(meanAngleDeg + anomalyAtEquinox)) - Math.sin(degToRad(anomalyAtEquinox)))
  );
}

/**
 * Ecliptic longitude λ☉ (degrees, [0, 360)) for a given day-of-year: uniform
 * motion plus the equation of centre. λ☉ = 0 at MARCH_EQUINOX_DAY.
 */
export function eclipticLongitudeForDayOfYear(dayOfYear: number): number {
  const meanAngle = (360 * (dayOfYear - MARCH_EQUINOX_DAY)) / DAYS_PER_YEAR;
  return normalizeDegrees(meanAngle + equationOfCenterDeg(meanAngle));
}

/**
 * Inverse of {@link eclipticLongitudeForDayOfYear}: the day-of-year (wrapped into
 * [1, 1 + DAYS_PER_YEAR)) at which the Sun has ecliptic longitude λ☉. Rounded to
 * 1e-9 day so that a whole day survives the round trip exactly; otherwise floating
 * point could put it just before midnight, on the previous calendar date.
 */
export function dayOfYearForEclipticLongitude(lambdaDeg: number): number {
  const lambda = normalizeDegrees(lambdaDeg);
  // Fixed-point iteration; each pass shrinks the error by a factor of about 30.
  let meanAngle = lambda;
  for (let i = 0; i < INVERSE_ITERATIONS; i++) {
    meanAngle = lambda - equationOfCenterDeg(meanAngle);
  }
  const daysSinceJanuary1 = MARCH_EQUINOX_DAY - 1 + (meanAngle * DAYS_PER_YEAR) / 360;
  const wrapped = roundSymmetric((daysSinceJanuary1 % DAYS_PER_YEAR) * 1e9) / 1e9;
  return (wrapped >= DAYS_PER_YEAR ? 0 : wrapped) + 1;
}

/**
 * Day-of-year (1-based, non-leap) of the first day of the given calendar month
 * (0 = January … 11 = December). January 1 → 1, February 1 → 32, etc.
 */
export function firstDayOfYearForMonth(monthIndex: number): number {
  const clamped = Math.max(0, Math.min(11, Math.floor(monthIndex)));
  let day = 1;
  for (let m = 0; m < clamped; m++) {
    day += MONTH_LENGTHS[m] ?? 31;
  }
  return day;
}

/**
 * Calendar month/day for a day-of-year, using a fixed non-leap year. The
 * day-of-year is floored and wrapped into [1, 365] first.
 *
 * @returns monthIndex 0 (January) … 11 (December), dayOfMonth 1 … 31.
 */
export function monthAndDayForDayOfYear(dayOfYear: number): { monthIndex: number; dayOfMonth: number } {
  let day =
    ((((Math.floor(dayOfYear) - 1) % DAYS_PER_CALENDAR_YEAR) + DAYS_PER_CALENDAR_YEAR) % DAYS_PER_CALENDAR_YEAR) + 1;
  for (let monthIndex = 0; monthIndex < MONTH_LENGTHS.length; monthIndex++) {
    const length = MONTH_LENGTHS[monthIndex] ?? 31;
    if (day <= length) {
      return { monthIndex, dayOfMonth: day };
    }
    day -= length;
  }
  return { monthIndex: 11, dayOfMonth: 31 };
}
