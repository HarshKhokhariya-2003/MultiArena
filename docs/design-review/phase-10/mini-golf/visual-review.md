# Mini Golf — visual review

Screenshots (`screenshots/`, taken on the Pixel 9 Pro emulator, debug build): course select (`4-gameplay.png`), Garden first hole, putt result, scorecard (`11-scorecard.png`), and one hole from four more environments: `hole-tropical-3` (octagon island, water, launch ramp), `hole-snow-6` (windmill on ice), `hole-sky-3` (floating islands, plank bridge, ramp), `hole-temple-4` (stone, gate, ramp), `hole-neon-6` (neon theme with windmills and gate). Each was inspected after rendering.

What works: cached static hole with mown stripes, slab thickness and drop shadow, extruded wall rims, surface textures, water, bridges, ramps, scenery per course; live windmills, sliders, gates, bumpers; shaded dimpled ball with contact shadow; putter that draws back with the drag; dotted guide from the real simulation; HUD with strokes and totals; scorecard with colour-coded scores.

Fixes made after viewing: the neon course initially used the default bright green for its fast lanes (now uses the theme ground and a faint grid), the windmill shadow was an oversized blob, slider-mode power bar was squashed over the control chips.

Known visual limits: only six of the eight environments were inspected in-game (Garden, Snow, Tropical, Sky, Temple, Neon — Pine and Desert were seen only as course-select previews); Skia mowing stripes are static; ball dimples are subtle at this size; the hole preview is the whole-hole view (no fly-over animation); zoom re-records the static layer when the camera moves.
