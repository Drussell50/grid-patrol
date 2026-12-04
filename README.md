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
2. **Drone Aviation & Geospatial Technologies AAS**: the second-year expansion. Coming soon.
3. **AAS in Utilities Technology**: stack the drone diploma with Power Line Construction & Maintenance, Utility Pipeline Technology, or Heating & Cooling Technology.

[Explore more](https://www.mitchelltech.edu/programs/geospatial-technologies/) and the Utilities step link to the official program pages.

## Scores

High scores are saved in this browser only. There is no shared kiosk scoreboard in this public copy. **SAVE** still works.

## Credits

Mitchell Technical College, Drone Aviation and Geospatial Technologies. The official Mitchell Tech logo is used with permission.

3D engine: [three.js](https://github.com/mrdoob/three.js) r187 (MIT). See `NOTICE` and `LICENSE`.

## Source

Built from the live v4 R11 kiosk build, source md5 `9c3c651f812ba855b3f098c31fa2d7d7`. This package is a standalone copy of that file plus license and this README. Changes from the kiosk file: the boot-failure message (the kiosk link to v3 `../` was removed, and it now shows the real error), and the phone/touch layer described above (head script, one added `<style id="gpm-css">` block, and a few small patches to the quality, pixel-ratio and joystick code). Desktop and kiosk behavior is unchanged. `apple-touch-icon.png` is the home-screen icon.
