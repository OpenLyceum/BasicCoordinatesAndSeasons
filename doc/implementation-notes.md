# Basic Coordinates and Seasons — Implementation Notes

See the [model](model.md) for the coordinate and solar geometry.

## Architecture

Each screen owns its state. `TerrestrialModel` and `CelestialModel` have inert
`step()` methods. Their flat maps and orthographic views observe the same point
through separate projections. Only `SeasonsModel` composes a `TimeModel`.
The matching initial latitudes on Terrestrial and Seasons are independent.

## Key design decisions

- Map panning writes `mapCenterLongitudeProperty` or `raOffsetProperty`. Moving
  the marker writes latitude/longitude or the shared `starRaProperty` and
  `starDecProperty`. Keeping these operations separate prevents camera motion
  from changing the answer in the readout.
- Treat `sunEclipticLongitudeProperty` as the solar clock. The month strip converts
  input to longitude using `SunPosition.ts`. Derive declination, right ascension,
  noon altitude and calendar labels from that angle. Feeding the rounded labels
  back into the clock would lose fractional days and change the year length.
- `SunbeamSpreadNode` must test for daylight before dividing by the sine of
  altitude. Preserve the clipping near grazing incidence.
- `seasonsViewGeometry.ts` fixes the screen directions of the orbit and side views.
  Earth is on the left in June so that the fixed axis leans toward the Sun. In the
  side view the land, grid, axis and observer share one projection.
- `skyMapGeometry.ts` does not wrap right ascension, so curves reach 24ʰ at the
  left edge and constellation lines across 0ʰ overhang into the next tile.
- `EditableNumberFieldNode` mirrors a real text input in the parallel DOM.
  `NumberFieldEditor` holds the editing rules: leaving the field applies the entry,
  and the text is always redrawn from the model afterwards.
- `FlatSkyMapNode` rounds total minutes before splitting fields so a minute carry
  reaches the next hour or degree.

## Catalog and maps

| Screen | NAAP animation | flashdev2 source (decompile target) |
|---|---|---|
| Terrestrial | `tc_flat.swf` | `mapExplorer/mapExplorer010.swf` |
| Terrestrial | `tc_globe.swf` | `longLatDemo/longLatDemo014.swf` |
| Celestial | `cec_flat.swf` | `simpleFlatSkyMap/simpleFlatSkyMap007.swf` |
| Celestial | `cec_sky.swf` | `skyMap/skyMap028.swf` |
| Seasons | `seasons_ecliptic.swf` | `eclipticSimulator/eclipticSimulator025.swf` (lab used 024) |

`npm run decompile` extracts ActionScript (see `scripts/decompile-flash.ts`), and
`npm run generate:bright-star-catalog` (`scripts/generate-bright-star-catalog.ts`) regenerates
`src/celestial/model/BrightStarCatalog.ts` from the decompiled `skyMap028.swf` source.


The generator recovers directions from the Flash disc rotations and applies
the magnitude cut. The sky renderer consumes parallel arrays, so preserve
index alignment when changing the filter.

`?earthMapResolution=low` selects the Flash outlines. The high-resolution
default is identical to RotatingSky's generated file. To refresh it, run
`npm run earth-shore` **in RotatingSky** and copy
`RotatingSky/src/common/view/EarthShoreDataHigh.ts` to
`src/common/model/EarthShoreDataHigh.ts` here.

## Accessibility

`MoveMarkerKeyboardHelpSection` describes arrow-key movement. On the Seasons
month strip an arrow moves one day. Keep the spoken date bound to the marker
when changing strip input or the calendar conversion.

## Testing

`tests/SunPosition.test.ts` checks cardinal longitudes, polar night, inverse
calendar mapping and month boundaries. `tests/SeasonsModel.test.ts` exercises
paused stepping and wrap through 360°. The Terrestrial and Celestial model
tests cover reset. Also drag across the flat map seam and confirm the sphere
marker stays continuous, then switch the beam display across zero altitude.
