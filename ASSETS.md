# Grid Patrol asset and license register

Every 3D model, texture, sound and library that ships in this repo, with its source and license.
Rule for new assets: self-made procedural three.js code, or CC0 only (for example Poly Haven, Kenney, Quaternius CC0, ambientCG),
with the exact source URL and license recorded here. No brand names or logos on any model.

| Asset | Where it is used | Source | License |
|---|---|---|---|
| Drone, power poles, crossarms, insulators, wires, transformers, substation, wind turbines, solar field, AI data center, houses, trees, grass, excavator, trucks, terrain, sky, particles | Game scene | Procedural three.js code written for this game (in `game.<hash>.html`) | Same as this repo (see `LICENSE`) |
| Drone body (round M12b) | Player drone: streamlined shell, canopy, nose sensor, battery, tapered arms, motor cans, landing skids | Procedural three.js code written for this game (`droneBody` in `GP12`); props, LEDs and camera gimbal are the original procedural parts | Same as this repo |
| Power-line hardware and site details (round M12c) | Ribbed insulators on every pole, pole-top transformers (tank, rims, lid, cooling fins, ribbed bushings, mounting band), substation bushing skirts, conservator tanks and control-house roof/HVAC/door frame, data-center roof parapets | Procedural three.js code written for this game (`models` in `GP12`), using the scene's existing materials; no outside files | Same as this repo |
| Fault sparks, heat glow and edge vignette (round M14) | Pooled instanced spark and glow billboards near the fault and hot targets, and a light CSS vignette on tablet and desktop at HIGH | Procedural code written for this game (`GP14`); the soft round sprite is drawn at runtime on a canvas; no outside files | Same as this repo |
| Static batching layer (round M12a, `GP12`) | Merges unchanging parts of the procedural models at load time to cut draw calls; adds no new art | Code written for this game | Same as this repo |
| Mitchell Tech campus (`campus_*.glb`) | Campus home base, Campus Tour | Drone photogrammetry of the Mitchell Tech campus; reduced, cropped game copy (west private homes removed). Not the full-resolution survey and no 3D Tiles | Used with permission of Mitchell Technical College |
| Mitchell Tech logo, `apple-touch-icon.png` | Title card, end screen, home-screen icon | Mitchell Technical College | Trademark, used with permission (see `NOTICE`) |
| three.js r187 engine and addons, GLTFLoader, KTX2Loader (`gp8lib.<hash>.js`) | Rendering, model loading | https://github.com/mrdoob/three.js | MIT |
| meshoptimizer decoder | GLB decompression | https://github.com/zeux/meshoptimizer | MIT |
| Basis Universal transcoder (`basis-<hash>/`) | KTX2 texture transcoding | https://github.com/BinomialLLC/basis_universal | Apache-2.0 |
| QR codes | End screen and start screen | Generated at build time with segno | BSD-3-Clause (tool); codes themselves have no license |
| `@neondatabase/serverless` (server only, `api/lb.js`) | Leaderboard function | https://github.com/neondatabase/serverless | MIT |

No HDRI, third-party glTF models, external textures, fonts or audio files are used as of round M16.
