/**
 * attachSkyCameraInteraction.ts
 *
 * Pointer + keyboard camera control for a sky/globe projection region:
 *   - plain drag / arrow keys   → free camera rotate
 *   - Alt-drag / Alt+arrows     → rotate about zenith only
 *
 * Projection-only: unlike the sibling motion2 sim's original this has no
 * SkyModel dependency — the sidereal-time drag mode and the shift-click "add
 * star" mode are not needed here, so they are dropped.
 */

import type { TReadOnlyProperty } from "scenerystack/axon";
import { roundSymmetric, type Vector2 } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { DragListener, KeyboardListener, type Node } from "scenerystack/scenery";
import { StringManager } from "../../i18n/StringManager.js";
import BasicCoordinatesAndSeasonsHotkeyData from "../BasicCoordinatesAndSeasonsHotkeyData.js";
import { normalizeDegrees, radToDeg } from "../SkyCoordinates.js";
import type { SkyProjection } from "../SkyProjection.js";

/** Radians of camera rotation per pixel of pointer movement. */
const SKY_ROTATE_SPEED = 0.01;

/** Radians of camera rotation per keyboard arrow press. */
const KEYBOARD_ROTATE_STEP = 0.1;

export type AttachSkyCameraInteractionOptions = {
  projection: SkyProjection;
  /** Localized accessible name for the focusable sky region. */
  accessibleNameProperty: TReadOnlyProperty<string>;
  /** Localized help text describing the arrow / Alt drag modes. */
  accessibleHelpTextProperty?: TReadOnlyProperty<string>;
};

/**
 * Makes `target` a focusable sky-camera control with pointer drag and keyboard
 * equivalents. Returns `target` for chaining.
 */
export const attachSkyCameraInteraction = <T extends Node>(
  target: T,
  options: AttachSkyCameraInteractionOptions,
): T => {
  const { projection, accessibleNameProperty, accessibleHelpTextProperty } = options;

  target.tagName = "div";
  target.focusable = true;
  target.accessibleName = accessibleNameProperty;
  if (accessibleHelpTextProperty) {
    target.accessibleHelpText = accessibleHelpTextProperty;
  }

  // Speak the new camera orientation after each keyboard rotation, so a screen-reader
  // user learns where the view now points rather than only that a key was pressed.
  const rotatedPatternProperty =
    StringManager.getInstance().getCommonA11yStrings().cameraRotatedResponsePatternStringProperty;
  const announceOrientation = (): void => {
    target.addAccessibleResponse(
      StringUtils.fillIn(rotatedPatternProperty.value, {
        azimuth: normalizeDegrees(roundSymmetric(radToDeg(projection.azimuthProperty.value))),
        // A negative projection elevation looks down from above; `+ 0` avoids a spoken "-0".
        elevation: roundSymmetric(-radToDeg(projection.elevationProperty.value)) + 0,
      }),
    );
  };

  let lastPoint: Vector2 | null = null;
  let dragMode: "simple" | "zenith" = "simple";

  // Pointer-only. Both plain and Alt+arrow rotation stay on the KeyboardListener below so every
  // binding keeps coming from BasicCoordinatesAndSeasonsHotkeyData — the same HotkeyData that
  // SkySphereKeyboardHelpSection renders in the keyboard help dialog. A RichDragListener would
  // claim the plain arrows outside that HotkeyData.
  target.addInputListener(
    new DragListener({
      start: (event) => {
        const domEvent = event.domEvent as { altKey?: boolean } | null;
        lastPoint = event.pointer.point.copy();
        dragMode = domEvent?.altKey ? "zenith" : "simple";
      },
      drag: (event) => {
        if (!lastPoint) {
          return;
        }
        const p = event.pointer.point;
        const dx = p.x - lastPoint.x;
        const dy = lastPoint.y - p.y;
        if (dragMode === "zenith") {
          projection.rotateAboutZenith(dx * SKY_ROTATE_SPEED);
        } else {
          projection.rotateBy(dx * SKY_ROTATE_SPEED, dy * SKY_ROTATE_SPEED);
        }
        lastPoint = p.copy();
      },
      end: () => {
        lastPoint = null;
      },
    }),
  );

  // Alt + Left/Right is the browser's Back/Forward on Windows and Linux. Scenery does not
  // cancel key defaults, so do it here or rotating the sphere could leave the sim.
  target.addInputListener({
    keydown: (event) => {
      const domEvent = event.domEvent;
      if (domEvent?.altKey && domEvent.key.startsWith("Arrow")) {
        domEvent.preventDefault();
      }
    },
  });

  target.addInputListener(
    new KeyboardListener({
      keyStringProperties: [
        ...BasicCoordinatesAndSeasonsHotkeyData.ROTATE_SKY.keyStringProperties,
        ...BasicCoordinatesAndSeasonsHotkeyData.ROTATE_ABOUT_ZENITH.keyStringProperties,
      ],
      fireOnHold: true,
      fire: (_event, keysPressed) => {
        if (
          keysPressed === "alt+arrowLeft" ||
          keysPressed === "alt+arrowRight" ||
          keysPressed === "alt+arrowUp" ||
          keysPressed === "alt+arrowDown"
        ) {
          const sign = keysPressed === "alt+arrowLeft" || keysPressed === "alt+arrowDown" ? -1 : 1;
          projection.rotateAboutZenith(sign * KEYBOARD_ROTATE_STEP);
          announceOrientation();
          return;
        }

        // Plain arrows: free camera rotate (left/right = azimuth, up/down = elevation).
        if (keysPressed === "arrowLeft") {
          projection.rotateBy(-KEYBOARD_ROTATE_STEP, 0);
        } else if (keysPressed === "arrowRight") {
          projection.rotateBy(KEYBOARD_ROTATE_STEP, 0);
        } else if (keysPressed === "arrowUp") {
          projection.rotateBy(0, KEYBOARD_ROTATE_STEP);
        } else if (keysPressed === "arrowDown") {
          projection.rotateBy(0, -KEYBOARD_ROTATE_STEP);
        }
        announceOrientation();
      },
    }),
  );

  return target;
};
