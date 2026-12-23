/**
 * EarthCloseUpNode.ts
 *
 * A side-on close-up of the Earth with the Sun far to the right (horizontal
 * parallel rays). The day hemisphere is the right half, night the left, split by
 * a vertical terminator. Earth's axis lies in the plane of the screen, so the
 * parallels are seen edge-on. Land, grid and axis are all tilted by the Sun's
 * declination δ, so the subsolar point (screen-rightmost, sun overhead)
 * sits at latitude δ; the observer marker rides the sunward limb at latitude φ,
 * where the angle between the horizontal ray and the local vertical is the noon
 * Sun altitude 90° − |φ − δ|.
 */

import { Multilink, type TReadOnlyProperty } from "scenerystack/axon";
import { Matrix3, Vector2, Vector3 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { Circle, DragListener, KeyboardListener, Node, Path, Text } from "scenerystack/scenery";
import { ArrowNode, PhetFont } from "scenerystack/scenery-phet";
import BasicCoordinatesAndSeasonsColors from "../../BasicCoordinatesAndSeasonsColors.js";
import { LATITUDE_RANGE, LOCATION_STEP_DEGREES, OBLIQUITY_DEGREES } from "../../BasicCoordinatesAndSeasonsConstants.js";
import BasicCoordinatesAndSeasonsHotkeyData from "../../common/BasicCoordinatesAndSeasonsHotkeyData.js";
import { type EarthShorePoint, getEarthShorePolygons } from "../../common/model/EarthShoreData.js";
import { degToRad, raDecToVector3, radToDeg } from "../../common/SkyCoordinates.js";
import { SkyProjection } from "../../common/SkyProjection.js";
import { StickFigureNode } from "../../common/view/StickFigureNode.js";
import { addFrontHemisphereSphericalPolygon } from "../../common/view/skyGraphics.js";
import { speakValueOnFocus } from "../../common/view/speakValueOnFocus.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { SeasonsModel } from "../model/SeasonsModel.js";
import { sideViewFrameMatrix } from "./seasonsViewGeometry.js";

const NCP = new Vector3(0, 0, 1);
const SCP = new Vector3(0, 0, -1);

/** Position of a parallel's label along its chord, from the midnight limb (0) to the noon limb (1). */
const LABEL_CHORD_FRACTION = 0.81;

/** Converts a unit shore-data point (earth-fixed) into an RA-frame direction. */
const shorePointToVector = (point: EarthShorePoint): Vector3 => {
  const lonHours = (Math.atan2(point.y, point.x) / (2 * Math.PI)) * 24;
  const latDeg = radToDeg(Math.asin(point.z));
  const raRad = (lonHours / 24) * 2 * Math.PI;
  const cosLat = Math.cos(degToRad(latDeg));
  return new Vector3(cosLat * Math.cos(raRad), cosLat * Math.sin(raRad), Math.sin(degToRad(latDeg)));
};

const POLAR_CIRCLE_LAT = 90 - OBLIQUITY_DEGREES;

export type EarthCloseUpNodeOptions = {
  radius: number;
  accessibleName?: TReadOnlyProperty<string>;
  accessibleHelpText?: TReadOnlyProperty<string>;
  /** Live latitude response spoken when a keyboard user nudges the observer. */
  accessibleObjectResponseProperty?: TReadOnlyProperty<string>;
};

const clampLatitude = (lat: number): number => Math.max(LATITUDE_RANGE.min, Math.min(LATITUDE_RANGE.max, lat));

export class EarthCloseUpNode extends Node {
  public constructor(model: SeasonsModel, options: EarthCloseUpNodeOptions) {
    const r = options.radius;

    const earth = new Circle(r, {
      fill: BasicCoordinatesAndSeasonsColors.earthOceanColorProperty,
      stroke: BasicCoordinatesAndSeasonsColors.cardinalLabelColorProperty,
      lineWidth: 1,
    });

    // Continents: a real orthographic globe viewed from the side (Sun to the right,
    // axis in the plane of the screen). The night overlay below darkens the far (left) half. The
    // camera is driven by the Sun direction so the face turns with the date.
    const projection = new SkyProjection({ center: Vector2.ZERO, radius: r });
    const land = new Path(null, {
      fill: BasicCoordinatesAndSeasonsColors.earthLandColorProperty,
      stroke: BasicCoordinatesAndSeasonsColors.sphereOutlineColorProperty,
      lineWidth: 0.35,
      opacity: 0.95,
      clipArea: Shape.circle(0, 0, r),
    });

    // Night hemisphere: the left half (terminator is the vertical diameter).
    const night = new Path(
      new Shape()
        .moveTo(0, -r)
        .arc(0, 0, r, -Math.PI / 2, Math.PI / 2, true)
        .close(),
      { fill: BasicCoordinatesAndSeasonsColors.terminatorShadeColorProperty },
    );

    // Tilted latitude grid, redrawn as the declination changes.
    const grid = new Path(null, {
      stroke: BasicCoordinatesAndSeasonsColors.gridColorProperty,
      lineWidth: 0.75,
      opacity: 0.8,
    });
    const northAxis = new Path(null, {
      stroke: BasicCoordinatesAndSeasonsColors.earthNorthAxisColorProperty,
      lineWidth: 2,
    });
    const southAxis = new Path(null, {
      stroke: BasicCoordinatesAndSeasonsColors.earthSouthAxisColorProperty,
      lineWidth: 2,
    });

    // Sun rays from the right: parallel arrows striking the sunward limb.
    const rayLayer = new Node({
      children: [-0.6, -0.2, 0.2, 0.6].map((yFrac) => {
        const y = yFrac * r;
        return new ArrowNode(r + 52, y, r + 6, y, {
          fill: BasicCoordinatesAndSeasonsColors.sunbeamColorProperty,
          stroke: null,
          headWidth: 10,
          headHeight: 11,
          tailWidth: 3.5,
        });
      }),
    });

    const subsolarDot = new Circle(4, {
      fill: BasicCoordinatesAndSeasonsColors.sunColorProperty,
      stroke: BasicCoordinatesAndSeasonsColors.cardinalLabelColorProperty,
      lineWidth: 0.5,
    });

    // Reference-circle labels (equator, tropics, polar circles, poles), toggled by
    // the earth-view "labels" checkbox and pinned to the sunward side of each
    // tilted parallel so they ride along as the Sun's declination changes.
    const controls = StringManager.getInstance().getControlStrings();
    const labelFont = new PhetFont(9);
    const labelColor = BasicCoordinatesAndSeasonsColors.cardinalLabelColorProperty;
    const makeLabel = (property: TReadOnlyProperty<string>): Text =>
      new Text(property, { font: labelFont, fill: labelColor, maxWidth: 90 });
    const circleLabels: { label: Text; lat: number }[] = [
      { label: makeLabel(controls.arcticCircleStringProperty), lat: POLAR_CIRCLE_LAT },
      { label: makeLabel(controls.tropicOfCancerStringProperty), lat: OBLIQUITY_DEGREES },
      { label: makeLabel(controls.equatorStringProperty), lat: 0 },
      { label: makeLabel(controls.tropicOfCapricornStringProperty), lat: -OBLIQUITY_DEGREES },
      { label: makeLabel(controls.antarcticCircleStringProperty), lat: -POLAR_CIRCLE_LAT },
    ];
    const labelsLayer = new Node({ children: circleLabels.map((c) => c.label) });
    model.earthLabelsVisibleProperty.link((visible) => {
      labelsLayer.visible = visible;
    });

    // Observer: a stick figure standing on the sunward limb (feet on the surface,
    // head pointing along the local vertical), draggable to change the latitude.
    const observer = new StickFigureNode({
      height: 22,
      cursor: "pointer",
      tagName: "div",
      focusable: true,
      ...(options.accessibleName && { accessibleName: options.accessibleName }),
      ...(options.accessibleHelpText && { accessibleHelpText: options.accessibleHelpText }),
    });

    observer.focusHighlight = Shape.bounds(observer.localBounds.dilated(5));

    super({
      children: [earth, land, night, grid, southAxis, northAxis, rayLayer, subsolarDot, labelsLayer, observer],
    });

    // Speak the observer's latitude to screen readers as a keyboard user nudges it.
    if (options.accessibleObjectResponseProperty) {
      speakValueOnFocus(observer, options.accessibleObjectResponseProperty);
    }

    // Drive the side camera from the Sun direction: the Sun sits at the right limb and
    // Earth's axis leans in the plane of the screen, so continents turn with the date.
    // Redraws the land each time.
    Multilink.multilink([model.sunRightAscensionProperty, model.sunDeclinationProperty], (raHours, decDeg) => {
      projection.frameMatrixProperty.value = sideViewFrameMatrix(raHours, decDeg);

      const landShape = new Shape();
      for (const polygon of getEarthShorePolygons("high")) {
        addFrontHemisphereSphericalPolygon(
          projection,
          polygon.map(shorePointToVector),
          landShape,
          (v) => projection.project(v),
          Vector2.ZERO,
          r,
        );
      }
      land.shape = landShape;
    });

    // Everything else goes through the same projection as the land. The noon meridian
    // (the Sun's right ascension) is the sunward limb.
    Multilink.multilink(
      [
        projection.viewMatrixProperty,
        model.sunRightAscensionProperty,
        model.sunDeclinationProperty,
        model.latitudeProperty,
        model.subsolarPointVisibleProperty,
      ],
      (_matrix, sunRa, sunDec, latitude, subsolarVisible) => {
        const noonPoint = (lat: number): Vector2 => projection.project(raDecToVector3(sunRa, lat));
        const midnightPoint = (lat: number): Vector2 => projection.project(raDecToVector3(sunRa + 12, lat));

        // Latitude grid: equator + tropics + polar circles, seen edge-on as chords.
        const gridShape = new Shape();
        for (const { lat } of circleLabels) {
          gridShape.moveToPoint(midnightPoint(lat)).lineToPoint(noonPoint(lat));
        }
        grid.shape = gridShape;

        // Reference-circle labels ride the sunward side of each parallel, stacked
        // along the tilted axis; poles sit at the axis tips.
        for (const { label, lat } of circleLabels) {
          label.center = midnightPoint(lat).blend(noonPoint(lat), LABEL_CHORD_FRACTION);
        }

        // Rotation axis, leaning toward the Sun by δ.
        northAxis.shape = new Shape().moveTo(0, 0).lineToPoint(projection.project(NCP));
        southAxis.shape = new Shape().moveTo(0, 0).lineToPoint(projection.project(SCP));

        // Subsolar point: Sun overhead, the screen-rightmost point (latitude δ).
        subsolarDot.center = noonPoint(sunDec);
        subsolarDot.visible = subsolarVisible;

        // Observer at local noon: feet on the limb, head (local −y) pointing radially outward.
        const feet = noonPoint(latitude);
        observer.matrix = Matrix3.translationFromVector(feet).timesMatrix(Matrix3.rotationZ(feet.angle + Math.PI / 2));
      },
    );

    // Drag / arrow-keys move the observer around the sunward limb to set the latitude.
    const setLatitudeFromPoint = (globalPoint: Vector2): void => {
      const local = this.globalToLocalPoint(globalPoint);
      // screen angle β = atan2(−y, x) = φ − δ  ⇒  φ = δ + β.
      const betaDeg = radToDeg(Math.atan2(-local.y, local.x));
      model.latitudeProperty.value = clampLatitude(model.sunDeclinationProperty.value + betaDeg);
    };
    observer.addInputListener(
      // Pointer-only: the arrow keys already nudge the latitude through the ARROW_KEYS listener
      // below, which is what BasicCoordinatesAndSeasonsHotkeyData documents in the keyboard help.
      // Adding a RichDragListener here would bind the same keys twice.
      new DragListener({ drag: (event) => setLatitudeFromPoint(event.pointer.point) }),
    );
    observer.addInputListener(
      new KeyboardListener({
        keys: [...BasicCoordinatesAndSeasonsHotkeyData.ARROW_KEYS],
        fireOnHold: true,
        fire: (_event, keysPressed) => {
          const current = model.latitudeProperty.value;
          if (keysPressed === "arrowUp" || keysPressed === "arrowRight") {
            model.latitudeProperty.value = clampLatitude(current + LOCATION_STEP_DEGREES);
          } else if (keysPressed === "arrowDown" || keysPressed === "arrowLeft") {
            model.latitudeProperty.value = clampLatitude(current - LOCATION_STEP_DEGREES);
          }
        },
      }),
    );
  }
}
