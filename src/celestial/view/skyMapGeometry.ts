/**
 * skyMapGeometry.ts
 *
 * Pure mapping from right ascension and declination to the flat sky map, whose
 * RA increases to the left (0ʰ at the right edge). RA is deliberately not
 * wrapped here: 24ʰ is the left edge, and a value outside [0, 24] lands in the
 * neighbouring tile, so a line that crosses 0ʰ is not drawn back across the map.
 */

import { Vector2 } from "scenerystack/dot";
import { HOURS_PER_DAY } from "../../common/SkyCoordinates.js";

/** Samples along a great circle over 24ʰ. */
const GREAT_CIRCLE_STEPS = 120;

export const raToMapX = (raHours: number, mapWidth: number): number =>
  (mapWidth * (HOURS_PER_DAY - raHours)) / HOURS_PER_DAY;

export const decToMapY = (decDeg: number, mapHeight: number): number => (mapHeight * (90 - decDeg)) / 180;

/** Map points of the great circle whose declination at each right ascension is `decAtRa`. */
export const greatCircleMapPoints = (
  decAtRa: (raHours: number) => number,
  mapWidth: number,
  mapHeight: number,
): Vector2[] =>
  Array.from({ length: GREAT_CIRCLE_STEPS + 1 }, (_, i) => {
    const ra = (HOURS_PER_DAY * i) / GREAT_CIRCLE_STEPS;
    return new Vector2(raToMapX(ra, mapWidth), decToMapY(decAtRa(ra), mapHeight));
  });

/**
 * The two right ascensions of a constellation line, at most 12ʰ apart. A line
 * across 0ʰ always overhangs the right edge (negative RA), because the map has a
 * tile to the left of every seam it shows but not always one to the right.
 */
export const unwrapRaPair = (raA: number, raB: number): [number, number] => {
  if (Math.abs(raA - raB) <= HOURS_PER_DAY / 2) {
    return [raA, raB];
  }
  return raA > raB ? [raA - HOURS_PER_DAY, raB] : [raA, raB - HOURS_PER_DAY];
};
