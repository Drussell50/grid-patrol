# Grid Patrol

A 3D kiosk game and explainer from [Mitchell Technical College](https://www.mitchelltech.edu/programs/geospatial-technologies/). Pilot a drone along a power line, find problems with thermal vision, and see how MTC students use drones, GIS, and on-campus AI.

This is **Grid Patrol v4 (round 11)**, packaged as a single static page so it can run on GitHub Pages at a subpath such as `https://drussell50.github.io/grid-patrol/`.

## Play

Serve this folder with any static file server (or open the Pages URL once it is published). Works in current **Safari (iPhone/iPad)**, **Chrome**, **Edge** and **Firefox**. The game prefers WebGPU and falls back to WebGL2.

- Click or tap **TAP TO FLY** on the title card, then tap again to leave the briefing and fly.
- Drag on the left side of the screen, or use **WASD** / arrow keys, to fly.
- **R** / **E** / **Page Up** climb; **F** / **Q** / **Page Down** descend.
- Get close to a problem and press **SCAN** or **Space**.
- **T** toggles thermal view; **C** changes the camera.
- **Explore** opens the grid explainer on the same page.

Quality (add to the URL):

- `?q=low` — cheaper preset (better on modest PCs)
- `?q=high` — full effects
- no `q` parameter — auto (HIGH, or LOW on a weak GPU; may step down if the frame rate drops)

## Phones and tablets

On a phone the page switches to a touch layout automatically (`pointer: coarse`, or an iOS / Android user agent):

- LOW quality, device pixel ratio `min(devicePixelRatio, 2)` capped by a pixel budget, stepping down 2 → 1.5 → 1.25 if the frame rate stays under about 45 fps, and a 512 px shadow map.
- A 150 px thumb pad on the left, large **UP / DOWN**, **THERMAL** and **SCAN** buttons on the right, all inside the safe area (`viewport-fit=cover`, `100dvh`).
- Buttons fire on touch-down (no click delay); pinch, double-tap zoom, the iOS long-press callout and rubber-band scrolling are blocked on the game area. The Explore page can still scroll.
- Portrait is playable; a dismissible hint suggests landscape. The end screen scrolls if it does not fit.
- If the graphics context is lost the page says so and reloads on tap; if startup fails it shows the real error text.
- Add `?q=low`, `?q=high` to override quality, or `?mobile=0` / `?mobile=1` to force the desktop or phone layout while testing.
- A ⛶ button toggles full screen where the browser allows it (Android, iPad, desktop). On iPhone it shows a one-time tip: Share, then Add to Home Screen.


## Round M4

This public copy adds a graphics pass on phones (lighting, house siding and shingles, fuller trees, and a clearer countdown number) while staying on the LOW quality preset.

A bonus wind-turbine blade inspection sits beside the original six power-line problems. Fly up to a blade and SCAN leading-edge erosion or lightning-strike damage. Finding both awards a Blade Inspector badge.

The end screen and Explore more show a short Mitchell Tech pathway (no credit counts or tuition):

1. **Drone Aviation & Geospatial Technologies**: one-year diploma, with the FAA Remote Pilot Certificate (Part 107).
2. **Drone Aviation & Geospatial Technologies AAS**: the second-year expansion. Starts Fall 2027.
3. **AAS in Utilities Technology**: stack the drone diploma with Power Line Construction & Maintenance, Utility Pipeline Technology, or Heating & Cooling Technology.

[Explore more](https://www.mitchelltech.edu/programs/geospatial-technologies/) and the Utilities step link to the official program pages.

## Round M5

Two new bonus segments sit beside the original six power-line problems. FIND 6, the hitboxes and the 120-second timer are unchanged, and each bonus find is worth 100 points.

- **Lidar corridor scan** (📡 on the route bar): fly close to a short power-line span and it turns into a point cloud colored by height. Red points show a tree inside the wire's clearance zone and orange points show a conductor sagging below the safe line. Yellow frames and tags mark both flags and turn green when scanned. Finding both earns the **Lidar Mapper** badge.
- **Pipeline patrol** (🛢️ on the route bar): a mown right-of-way with yellow marker posts crosses the route, with a GIS overlay of the buried line, valves and ROW edges. SCAN the excavator digging on the right-of-way and the dead-grass leak sign. Finding both earns the **Pipeline Patrol** badge.

Under the Utilities Technology step on the pathway card, a tap-to-learn panel ("How drone & GIS skills help pipelines") has a small diagram and short notes on right-of-way patrol, leak signs, GIS mapping and as-built surveys. The card wording is unchanged except that step 2 now reads "Starts Fall 2027".

Other changes: the RTK explainer uses generic terms (RTK base station, GNSS receiver) with no brand names, and on portrait phones the end screen scrolls below the full-screen and sound buttons so badges never sit under them.

## Round M6

The lidar and pipeline bonuses stay in the same places on the route. FIND 6, the hitboxes and the 120-second timer are unchanged.

- **Lidar corridor scan**: the point cloud is denser (about 6,500 points on phones) with a cleaner height color ramp and a scan-sweep as the drone passes. Flags still read as a tree inside the clearance zone and a sagging wire. Finding both earns the **Lidar Mapper** badge.
- **Pipeline patrol**: two positive flags, no leak or damage wording. SCAN **Map the valve location** and **Locate the dig site**. Finding both earns the **Pipeline Patrol** badge and offers a short guided-dig scene.
- **Guided dig**: after both pipeline flags, tap **GUIDED DIG**, then the one-button **AUTO DIG**. The view switches to an excavator with a machine-guidance display (bucket depth, mapped pipe, and a safe-zone line). The bucket stops at the safe line, shows "Pipe exposed safely — no strike," and awards +200 points and the **Safe Digger** badge. The mission timer pauses during the dig and resumes when you tap **BACK TO DRONE**.
- The pathway tap-to-learn panel now includes a **Guided digging** note (GNSS/RTK machine guidance using the mapped depth) and no longer mentions leak signs.

Other wording is unchanged: step 2 still reads "Starts Fall 2027," and the RTK explainer stays generic (RTK base station, GNSS receiver) with no brand names.

## Round M7

Same route, same FIND 6, same hitboxes and the same 120-second timer. This round improves the guided dig and the career results.

- **Career results**: each end-screen result card now uses the wording of the Drone Aviation & Geospatial Technologies program page at mitchelltech.edu. Role chips are the official careers (for example GIS Specialist, Drone / UAS Operator, Survey Technician, Utilities Geospatial Technician, Remote Sensing Specialist, Spatial Data Analyst, 3D Modeling & Digital Twin Technician, AI-Enhanced Mapping Professional). There are six result types: Drone Pilot, GIS Mapper, Inspection Tech, Utilities Geospatial Tech, Digital Twin Builder and AI Mapping Pro. No credits, tuition, salary or placement numbers.
- **Easier guided-dig start**: when both pipeline flags are found, a "Guided dig ready!" shout appears, then a pulsing **GUIDED DIG** button with a halo and arrows. In the cab, **AUTO DIG** is a large pulsing button near the thumb with the prompt "Tap AUTO DIG to start the guided dig" and an arrow. The dig still starts by itself if nobody taps.
- **In-cab view**: the scene opens with a short look at the full-size machine-guidance screen (about 3 seconds, tap to skip), then the guidance display becomes the main view. It shows the bucket tip tracked against the GIS pipe model and the safe line, the RTK FIX badge, and bucket, pipe and gap readouts. The pipe and the safe-line plane also glow in the trench in the 3D world.
- **New excavator model**: tracked undercarriage with rollers, a cab with glass, counterweight, boom, stick and bucket with hydraulic cylinders that move with the arm, a GNSS antenna mast, yellow paint with decals and lights. It digs into a trench and builds a spoil pile. Detail is kept light on LOW (phones).
- Layout is checked on iPhone portrait and landscape sizes, iPad, Android and desktop, with no overlap with the corner buttons, the timer, the score or the success card. Scoring (+200 and the **Safe Digger** badge) and the timer pause during the dig are unchanged.

## Scores

High scores are saved in this browser only. There is no shared kiosk scoreboard in this public copy. **SAVE** still works.

## Credits

Mitchell Technical College, Drone Aviation and Geospatial Technologies. The official Mitchell Tech logo is used with permission.

3D engine: [three.js](https://github.com/mrdoob/three.js) r187 (MIT). See `NOTICE` and `LICENSE`.

## Source

Built from the live v4 R11 kiosk build, source md5 `9c3c651f812ba855b3f098c31fa2d7d7`. This package is a standalone copy of that file plus license and this README. Changes from the kiosk file: the boot-failure message (the kiosk link to v3 `../` was removed, and it now shows the real error), and the phone/touch layer described above (head script, one added `<style id="gpm-css">` block, and a few small patches to the quality, pixel-ratio and joystick code). Desktop and kiosk behavior is unchanged. `apple-touch-icon.png` is the home-screen icon.
