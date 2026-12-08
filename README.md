# Grid Patrol

A 3D kiosk game and explainer from [Mitchell Technical College](https://www.mitchelltech.edu/programs/geospatial-technologies/). Pilot a drone along a power line, find problems with thermal vision, and see how MTC students use drones, GIS, and on-campus AI.

This is **Grid Patrol v4 (round 16)**, packaged as a single static page so it can run on GitHub Pages at a subpath such as `https://drussell50.github.io/grid-patrol/`.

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

## Round M8

Same route, same FIND 6, same hitboxes and the same 120-second timer. This round adds the real Mitchell Tech campus as home base and a fast-loading start.

- **Campus home base**: the drone lifts off from a launch pad on the Mitchell Tech campus during the 3-2-1 countdown and is at the usual start point when play begins. At the end it flies home to campus, and the attract loop includes a short campus flyover. The campus is a reduced, cropped copy of a drone photogrammetry model of the campus (private homes to the west are removed). It is not the full-resolution survey data, and no 3D Tiles are included.
- **Progressive campus**: a small 1.2 MB version loads first, then the 8.7 MB main version (about 400,000 triangles) swaps in. Tablets and desktops on a fast connection also download a much sharper 23.9 MB version (about 820,000 triangles, 8192-pixel textures), which swaps in on the start or end screen, never mid-mission. The campus loads after the game is playable, with a small "Loading campus…" indicator in the corner.
- **Loading screen**: a tiny first page paints right away with the Grid Patrol and Mitchell Tech branding, a progress bar driven by the real bytes downloaded, and short program and mission cards that rotate every few seconds (tap for the next one). Graphics warm-up happens behind it. If loading fails, it shows a friendly Retry button.
- **QR codes**: the attract and end screens show a QR code to https://grid-patrol-drussell.vercel.app/ so players can open the game on their phone. The codes are generated at build time; no third-party service is used.
- **Faster repeat visits**: a service worker keeps the game and campus files on the device, so a second visit or a kiosk opens quickly and works offline. The page itself is always checked online first, so new rounds show up right away. Add `?nosw` to the address to remove the service worker and its cache.

Files: `index.html` is the small loader page. The game itself is `game.<hash>.html`, the campus models are `campus_*.<hash>.glb`, the model loader is `gp8lib.<hash>.js` and the texture transcoder is in `basis-<hash>/`. Hashed files never change, so browsers can cache them for a long time (`vercel.json` sets the cache headers on Vercel). Third-party notices are in `NOTICE` and `NOTICE-M8.txt`.

## Round M9

A second mission: **Campus Tour**. Pick it from the start screen (the 🏫 Campus Tour button above TAP TO FLY); tapping anywhere else still starts the power line mission exactly as before (same route, FIND 6, hitboxes and 120-second timer).

- Free flight over the drone photogrammetry model of the Mitchell Tech campus with the same drone controls.
- 7 gold checkpoint rings at campus landmarks (Substation Outside Lab, outdoor power line lab, a campus lab building, Energy Training Center, Nordby Trades Center, Campus Center, Muth Electric Technology Center). An arrow and marker point to the next ring.
- Each ring shows a short Drone and Geospatial skills card (inspection, lidar, flight planning, GPS, GIS mapping, photogrammetry, and the program itself).
- 150-second tour: 100 points per ring, plus 10 points per second left and 200 for finishing.
- The end screen has the QR codes and a **Play the other mission** button.
- The tour waits for the campus model to load, and is hidden with `?nocampus`. Same loader and service worker as M8 (new cache version); `?nosw` still turns the worker off.

## Round M10

A campus overview at the start of both missions.

- The first time you start a mission, the camera makes a 5-second high pass over the Mitchell Tech campus, then eases down behind the drone on the launch pad, and the normal 3-2-1 countdown starts.
- Tap anywhere to skip it. It plays once per visit: replays, **Fly again** and **Play the other mission** go straight to the countdown.
- The mission timers do not run during the overview (power line 120 s, Campus Tour 150 s). Route, targets, hitboxes and scoring are unchanged.
- It uses the campus model that is already loaded (no extra download) and is skipped if the campus is not loaded yet, with `?nocampus`, or with `?noovw`.

## Round M11
- **Top Pilots leaderboard.** Separate boards for the power line mission and the Campus Tour, each with Today, This week and All-time tabs (Central time; weeks start Monday). Top 10 on the start screen (tap the top-pilot line) and on both end screens, with "You're #N" after a run.
- **Initials only.** Players enter 3 letters A–Z on big on-screen keys (no text field, no zoom). A blocklist rejects offensive initials in the game and on the server. No names, emails or other personal info are collected.
- **Server checks** (`api/lb.js`, Vercel function): signed single-use run tokens, plausible maximums from each mission's score formula and the run time, and rate limits keyed by a hashed IP that expires within minutes.
- **Works offline.** If the online board is unavailable (or on the kiosk), the game keeps a board on the device. The service worker never caches `/api/`.
- **Pitch line** next to the QR codes on both end screens and as a loader card: "Liked flying over campus? That 3D campus was made from drone mapping. Learn to fly, map and build 3D models like this in Drone Aviation & Geospatial Technologies."


## Round M12a
- **Faster drawing, same look.** At load the game merges the parts of its procedural models that never move on their own (substation, special poles, wind turbine towers, rotors and beacons, the pole-line hardware, the data center and the drone body) into one piece per material. On an emulated iPhone 390x844 at LOW quality, draw calls at the pad dropped from about 675 to about 315; on a tablet at HIGH, from about 775 to about 230. Gameplay, targets, hit areas, timers and controls are unchanged. Add `?nom12` to the URL to turn it off for comparison.
- **Asset register.** `ASSETS.md` lists every model, texture and library with its source and license.

## Round M12b
- **New drone body.** A streamlined procedural body with a canopy, nose sensor window, battery pack, tapered arms, motor cans and landing skids. Props, lights and the camera gimbal behave exactly as before, and the body is still drawn in one piece per material, so it adds no draw calls. Add `?nom12b` to the URL to see the round 12a body.

## Round M12c
- **Better hardware and site models.** Ribbed insulators on every pole (target poles too, so they still match), pole-top transformers with cooling fins and ribbed bushings, conservator tanks and ribbed bushings at the substation, a detailed control house, and roof parapets on the data center. Everything is drawn with the scene's existing materials and batched into existing draws, so it adds no draw calls and actually renders about 8% fewer triangles. Add `?nom12c` to the URL to see the round 12b models.
- **Tablet corner fix.** At the 1180x820 tablet size the title-screen button now sits 4 px further left, so it no longer touches the full-screen button. No other screen size changes.

## Round M13
- **Higher-detail campus.** The Mitchell Tech campus model was re-exported from a reduced copy of the drone mapping data (the west homes are still cut, and the full-resolution survey and 3D Tiles are not included). The main version goes from about 255,000 to 400,000 triangles (7.7 to 8.7 MB). The sharp version for tablets and desktops goes from 255,000 to about 820,000 triangles with 8192-pixel textures (29.3 MB to 23.9 MB, now compressed as ETC1S KTX2). Phones never download the sharp version; it streams after the game is tappable on a fast connection, and swaps in only on the start or end screen. The far (2.4 MB) and low (1.2 MB) versions are unchanged. Gameplay is unchanged.

## Round M14
- **Landscape flyover reframe.** In landscape (phones, tablets, desktop) the 5-second campus overview now opens high over the south-southeast and looks steeply down, so the whole cropped campus is centered in frame. The highway at the north edge and the cut west edge stay out of view. Portrait is unchanged. The overview still ends on the same chase camera behind the drone.
- **Fault and heat effects.** Small orange sparks flicker at the broken crossarm and the storm-damage site, and a soft glow with rising heat puffs shows on the hot targets when thermal view is on. Each is one pooled, instanced draw, only active near the targets while you fly, and never part of hit testing.
- **Light vignette.** Tablets and desktops at HIGH quality get a very light edge vignette (a CSS overlay, not an extra render pass). Phones get no post effect. A bloom pass was left out to protect load time and frame rate.
- Add `?nom14` to turn all of round 14 off (the overview goes back to the round 13 camera path). Gameplay, hitboxes, timers, HUD and buttons are unchanged.

## Round M16
- **Explore page scroll fix.** The loader's `html,body{height:100%;overflow:hidden}` rule was never lifted, so the "Explore more" program page was clipped to one screen: the mouse wheel, trackpad, PageDown/Space/arrow keys (desktop Chromium and Firefox) and touch scrolling (phones and tablets) did nothing. The page now unlocks scrolling only while the explore page is open (`html.gpx`, set on enter and cleared on leave, with the scroll position reset), so the game screens, the iOS bar-hide setup and every in-game control stay exactly as they were.
- **Reading pause.** After each power line scan result and after each Campus Tour ring (not the last ring, which ends the tour) the game holds for a 3 second countdown so the info card can be read. A **Continue** button becomes tappable after about 1 second. The game timer, drone input and physics are all frozen for the pause, so reading never costs points. `?nopause` turns it off.
- **Leaderboard rule for the pause** (`api/lb.js`). New clients send `pc` (number of pauses) and `pz` (total paused milliseconds) with the score parts. The server:
  - treats a score with neither field (older clients) exactly as before;
  - rejects (422 `pause`) a submit with only one of the two, or with non-integer, negative or null values;
  - requires `0 <= pc <= pauses the run could have had` (power line: `pc <= f`, the number of scans; tour: `pc <= n-1` when all 7 rings were flown, otherwise `pc <= n`);
  - requires `0 <= pz <= pc x 3500 ms` (a pause is 3000 ms; the cap is 3500 ms each), and `pc = 0` needs `pz = 0`;
  - leaves the paused time out of the run's time: the usual minimum-time check `age >= need` becomes `age >= need + pz/1000` (422 `too-quick`).
  The GitHub Pages copy has no API of its own; its client posts to the same Vercel `/api/lb`, so one server deploy covers both sites.

## Round M17 (overnight audit fixes)
- **No more double download on iPhone/iPad.** The loader's `<link rel=preload>` for the game file was not reused by WebKit's `fetch()`, so Safari downloaded the 1.28 MB (gzipped) game file twice on a first visit. The preload is gone; the fetch already starts at the same moment.
- **Starts with storage blocked.** With "block all cookies" (or a managed device that disables storage), reading saved settings threw and the game stopped at the loader with a misleading "needs WebGL2" message. A small in-memory stand-in is used instead (settings just don't persist). `?nom17` turns the M17 client fixes off.
- **No drone hum in a background tab.** Audio is suspended while the page is hidden and resumed when it is visible again.
- **Leaderboard API** (`api/lb.js`): mission names are looked up as own properties only (`__proto__`, `constructor` and similar are rejected with 400 instead of being accepted or causing a 503), and an oversized streamed body gets a clean 400. Validation is only stricter; scoring rules, pause rules and rate limits are unchanged.

## Round M18 (player-flow fixes, accessibility)
- **Leaderboard API hardening** (from PR #1, shipped in 414c590): an identical re-submit of the same run is idempotent, each run token can save once (unique index; old rows kept), junk requests have their own limit, the client IP comes from Vercel's forwarded header, and request bodies are parsed more strictly. Per-IP rate caps, scoring, timing and pause rules are unchanged.
- **Reading pause** (from PR #3): flight controls and scan buttons are frozen while the countdown is up, the countdown only runs while the tab is visible (still capped at 3.5 s per pause on the server), the guided-dig offer waits until the pause ends, and Continue is placed inside the safe areas and re-placed on rotate.
- **Loader tap**: tapping the ready loader no longer falls through and starts a mission; the loader now just says "Ready!".
- **Keyboard**: Enter starts from the title card, initials can be typed (Enter saves, and checks the same blocklist the server uses), Escape closes Top Pilots, and keyboard focus stays inside Top Pilots while it is open.
- **Reduced motion**: with the OS "reduce motion" setting the title pulses, confetti sparks and camera shake are off, propellers spin slowly and the attract camera drifts at 40% speed.
- **Tap targets**: the full-screen, help, initials and board buttons are at least 44 px.
- **Explore scroll on WebKit**: the explore page's scroll container uses a full-height root so Safari scrolls it reliably.
- **Faster start (from PR #2, ported into the build source):** the start-up file is now about 0.35 MB instead of 2.7 MB. The game engine is a separate cached `core.<hash>.js` that loads in parallel, the Explore page (markup + script, about 0.9 MB) is fetched the first time Explore is opened, and the AI photo is a separate cached `ai.<hash>.jpg`. On a simulated slow 3G connection the game is ready in about 15 s instead of 32 s.
- **Loading cards keep their time:** each loading card stays on screen at least as long as it did before (desktop: first card 8.5 s, then 3.2 s; phones and tablets: 3.3 s, then 3.2 s), and at least two cards show before the loader fades. A tap still skips once the game is ready.

## Scores

Scores go to the shared Top Pilots board (initials only) when it is online, and are always kept in this browser too. Offline or on the kiosk, the board shows this device's scores.

## Credits

Mitchell Technical College, Drone Aviation and Geospatial Technologies. The official Mitchell Tech logo is used with permission.

3D engine: [three.js](https://github.com/mrdoob/three.js) r187 (MIT). Campus model loading uses the three.js glTF/KTX2 loaders (MIT), the meshoptimizer decoder (MIT) and the Basis Universal transcoder (Apache-2.0). See `NOTICE`, `NOTICE-M8.txt` and `LICENSE`.

## Source

Built from the live v4 R11 kiosk build, source md5 `9c3c651f812ba855b3f098c31fa2d7d7`. This package is a standalone copy of that file plus license and this README. Changes from the kiosk file: the boot-failure message (the kiosk link to v3 `../` was removed, and it now shows the real error), and the phone/touch layer described above (head script, one added `<style id="gpm-css">` block, and a few small patches to the quality, pixel-ratio and joystick code). Desktop and kiosk behavior is unchanged. `apple-touch-icon.png` is the home-screen icon.
