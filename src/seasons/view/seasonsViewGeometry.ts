/**
 * seasonsViewGeometry.ts
 *
 * Pure geometry behind the Seasons pictures, kept apart from the Nodes so that
 * the directions a student reads off the screen (which way the axis leans, where
 * the Sun is) can be unit-tested. Screen coordinates have +x right and +y down.
 */

import { Matrix3, Vector2, Vector3 } from "scenerystack/dot";
import { OBLIQUITY_DEGREES } from "../../BasicCoordinatesAndSeasonsConstants.js";
import { degToRad, normalizeDegrees, raDecToVector3, radToDeg } from "../../common/SkyCoordinates.js";

/**
 * Screen angle (° counterclockwise from +x) of Earth minus the Sun's ecliptic
 * longitude. It puts Earth on the left at the June solstice, so an axis that
 * always leans right then leans toward the Sun, and on the right in December.
 */
const ORBIT_ANGLE_OFFSET_DEGREES = 90;

/** Clockwise screen rotation (radians) of the orbit view's Earth, fixed all year: the north end leans right. */
export const ORBIT_AXIS_ROTATION = degToRad(OBLIQUITY_DEGREES);

const NCP = new Vector3(0, 0, 1);

/** Earth's position relative to the Sun, on an orbit of the given radius foreshortened vertically. */
export const orbitPosition = (sunLongitudeDeg: number, radius: number, foreshorten: number): Vector2 => {
  const angle = degToRad(sunLongitudeDeg + ORBIT_ANGLE_OFFSET_DEGREES);
  return new Vector2(radius * Math.cos(angle), -radius * foreshorten * Math.sin(angle));
};

/** Inverse of {@link orbitPosition}: the Sun's ecliptic longitude when Earth lies toward `point`. */
export const sunLongitudeFromOrbitPoint = (point: Vector2, foreshorten: number): number =>
  normalizeDegrees(radToDeg(Math.atan2(-point.y / foreshorten, point.x)) - ORBIT_ANGLE_OFFSET_DEGREES);

/**
 * SkyProjection frame for the side view: the Sun on the right, and up along the
 * part of the celestial pole that is perpendicular to the Sun. Earth's axis then
 * lies in the plane of the screen, leaning toward the Sun by its declination.
 */
export const sideViewFrameMatrix = (sunRaHours: number, sunDecDeg: number): Matrix3 => {
  const sun = raDecToVector3(sunRaHours, sunDecDeg);
  const up = NCP.minus(sun.timesScalar(NCP.dot(sun))).normalized();
  const toward = sun.cross(up);
  // SkyProjection maps screen-right to −X, so the first row is the anti-solar direction.
  return Matrix3.rowMajor(-sun.x, -sun.y, -sun.z, toward.x, toward.y, toward.z, up.x, up.y, up.z);
};

/** Length of the arrow from Earth toward a Sun drawn `sunDistance` away, stopping short of the Sun's disc. */
export const sunArrowLength = (sunDistance: number, sunRadius: number, maxLength: number): number =>
  Math.max(0, Math.min(maxLength, sunDistance - sunRadius));
