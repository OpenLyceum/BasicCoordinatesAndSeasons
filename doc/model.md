# Basic Coordinates and Seasons — Model

The same spherical geometry locates an observer, a star and the overhead Sun.
See [implementation notes](implementation-notes.md) for the projections and catalog.

## Overview

The simulation is a SceneryStack port of the NAAP **Basic Coordinates and Seasons** lab
([astro.unl.edu/naap/motion1](https://astro.unl.edu/naap/motion1/motion1.html)). It teaches the
coordinate systems students need before positional astronomy, then uses them to explain the seasons.

The lab unfolds across three screens with a deliberate progression:

1. **Terrestrial Coordinates** — longitude λ and latitude φ locate a point on Earth. The same observer
   appears on a flat equirectangular map and on an orthographic globe so students connect the 2D
   projection to the sphere. Optional overlays show meridians, parallels, the date line, reference
   cities, and geographical circles tied to Earth's axial tilt (equator, tropics, polar circles).
2. **Celestial Coordinates** — right ascension α and declination δ locate a point on the celestial
   sphere, in direct analogy to longitude and latitude. A flat sky map and a celestial sphere show the
   same equatorial grid. Bright stars and optional zodiac stick figures provide context; overlays can
   show the celestial equator, ecliptic, galactic equator, equinox/solstice markers, and the poles.
3. **Seasons** — Earth orbits the Sun with its rotation axis tilted **ε = 23.4°** from the orbital
   normal. The tilt (not Earth–Sun distance) drives the seasons: it sets the Sun's declination through
   the year, which sets noon altitude at each latitude. Students can view an orbit diagram, a
   celestial-sphere view, Earth close-ups, and sunbeam angle or spread diagrams; play/pause advances the
   calendar through the year.

Screens 1 and 2 are **pure coordinate geometry** — no time evolution, no physics step. Only the
Seasons screen advances a date while playing.

## Quantities and units

| Quantity | Symbol | Units | Range / notes |
|---|---|---|---|
| Longitude | λ | degrees (+E) | −180° – +180° |
| Latitude | φ | degrees (+N) | −90° – +90° |
| Right ascension | α | hours | 0 h – 24 h |
| Declination | δ | degrees | −90° – +90° |
| Axial tilt (obliquity) | ε | degrees | 23.4° (fixed) |
| Sun's ecliptic longitude | λ☉ | degrees | 0° – 360° (0° = March equinox) |
| Day of year | — | days | 1 ≤ day < 366.24 (continuous orbital day) |
| Noon Sun altitude | h | degrees | can be &lt; 0 (polar night) |

Coordinate readouts can be shown in decimal form or to whole minutes (hours and minutes for right ascension, degrees and arcminutes for angles).

## Governing equations (Seasons screen)

Project the Sun's direction onto the equatorial frame. With angles in degrees,
divide the wrapped right ascension angle by 15 to obtain hours.

```
sin δ☉ = sin ε · sin λ☉
α☉ (hours) = (atan2(sin λ☉ · cos ε, cos λ☉) mod 360°) / 15°
```

The Sun reaches its highest altitude at local noon. The absolute difference
accounts for transits on either side of the zenith.

```
h = 90° − |φ − δ☉|
```

The date sets the Sun's longitude through the first-order equation of centre. On orbital day *d*,

```
m = 360° × (d − 79.6) / 365.24
λ☉ = m + 1.91° × (sin(m + M₀) − sin M₀)
```

wrapped to one turn. Day 1 starts January 1, day 79.6 is the March equinox, and M₀ = 74.8° is the
mean anomaly there (perihelion on day 3.7, eccentricity 0.0167). The seasons then have their unequal
lengths, with the solstices and equinoxes on March 20, June 21, September 22 and December 21.
At normal speed the model advances 5 days per real second, at slow speed one third as fast.
The step button moves one day.

## Reading the displays

- **Terrestrial Coordinates** starts at Lincoln (40.8° N, 96.7° W), with Greenwich
  at map center. Dragging the observer changes the coordinates. Panning changes the map center.
- **Celestial Coordinates** starts at α = 8 h, δ = +30°, with a 16.5 h map offset.
  The marker on the sphere and the marker on the map always identify the same direction.
- **Seasons** starts on day 41 (February 10) at 40.8° N with the orbit, side view and
  beam angle showing. The subsolar latitude equals δ☉. At this observer's latitude the
  June and December solstice noon altitudes are 72.6° and 25.8° respectively.
  In the spread view a beam of radius *r* makes an ellipse with semiaxes *r* and
  *r*/sin *h*. The drawing caps its length near the horizon and hides it for *h* ≤ 0°.
  It illustrates illumination per unit area without computing day length or temperature.

## Simplifications and assumptions

- **Orbit drawn as a circle** (NAAP same). The eccentricity enters only through the dates above, not the
  Earth–Sun distance. No equation of time, precession, nutation, atmospheric
  refraction, twilight bands, or leap years in the calendar display (month lengths use a fixed
  non-leap 365-day table while orbital math uses 365.24 days/year. Flooring and wrapping the day places the extra 0.24 day on January 1).
- **Fixed obliquity** ε = 23.4°.
- **Celestial sphere at infinite distance**; bright-star positions are fixed (`BrightStarCatalog`).
- Coastlines are visual guides. High detail uses Natural Earth 1:110 million land
  polygons by default. Low detail uses the NAAP globe outlines.

## References

- [NAAP Basic Coordinates and Seasons](https://astro.unl.edu/naap/motion1/motion1.html)
  and the [UNL Flash sources](https://github.com/astroUNL/flash-animations/tree/79f31b77d222bd08a3b99ef57fb1f6f5da7b31c1).
  The sky map supplies 4,103 stars through visual magnitude 5.8. The
  [catalog notes](implementation-notes.md#catalog-and-maps) describe how to rebuild the snapshot.
- [Natural Earth land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/).
