# Grid Patrol

A 3D kiosk game and explainer from [Mitchell Technical College](https://www.mitchelltech.edu/programs/geospatial-technologies/). Pilot a drone along a power line, find problems with thermal vision, and see how MTC students use drones, GIS, and on-campus AI.

This is **Grid Patrol v4 (round 11)**, packaged as a single static page so it can run on GitHub Pages at a subpath such as `https://drussell50.github.io/grid-patrol/`.

## Play

Serve this folder with any static file server (or open the Pages URL once it is published). Use a current **Chrome** or **Edge** browser. The game prefers WebGPU and falls back to WebGL2.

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

## Scores

High scores are saved in this browser only. There is no shared kiosk scoreboard in this public copy. **SAVE** still works.

## Credits

Mitchell Technical College, Drone Aviation and Geospatial Technologies. The official Mitchell Tech logo is used with permission.

3D engine: [three.js](https://github.com/mrdoob/three.js) r187 (MIT). See `NOTICE` and `LICENSE`.

## Source

Built from the live v4 R11 kiosk build, source md5 `9c3c651f812ba855b3f098c31fa2d7d7`. This package is a standalone copy of that file plus license and this README. The only code change is the boot-failure message: the kiosk link to v3 (`../`) was removed because v3 is not part of this package.
