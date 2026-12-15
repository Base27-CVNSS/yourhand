# YourHand Sink Lab 3D — Bimanual dishwashing kinematics (v2)

**Entry:** `web/sink-lab/index.html` · **Public path:** `/yourhand/web/sink-lab/` (requires GitHub Pages configured).
This independent browser demonstrator does not modify or launch the AIRSEAI Isaac Sim, URDF, ROS, sensor, or LeRobot pipelines in the repository.

## Start

```bash
git clone https://github.com/Base27-CVNSS/yourhand.git
cd yourhand
python -m http.server 8000
# Visit http://localhost:8000/web/sink-lab/
```

Requires a modern browser with WebGL, ES import maps, network access to the **pinned Three.js 0.180.0 CDN**. Microphone recognition is optional and browser-dependent; typed Vietnamese commands always remain available. Do not run the page as `file://`, because browser module security rules can block it.

Run tests (Node >= 20): `cd web/sink-lab && npm test`.

## Design / responsibility boundaries

```text
index.html + style.css   UI, viewport, camera tools, voice and servo controls
main3d.js                UI orchestration, motion timeline, episode JSON export
simulation-core.js       Pure deterministic six-phase state machine
robot-hand.js            Five-finger bilateral kinematic chain, 2-link arm visualization
scene3d.js               Three.js renderer, objects, picking, camera, water particles
tests/                   Node built-in unit tests for transitions and command parsing
```

Coordinate frame is a **schematic world frame** with units labeled illustrative metres:
- **+X** to the right across the counter.
- **+Y** vertically upward.
- **+Z** toward the user/operator. The sink back is at negative Z.

Robot models are procedural original geometry in gold/black, based on the *visible design cues* of the user-supplied photograph. The photograph itself and manufacturer geometry are not embedded or redistributed. The model has **five fingers per hand** with **three visible hinge angles per finger**, totaling 15 visible hinges per hand. There are **five independently commanded percent channels** per hand (coupled visual joints) plus wrist target translation. The UI exposes three manual wrist target sliders (**X, Y, Z**) for the selected hand; out-of-reach points are clamped to the 2-link reach sphere. Do **not** equate 15 animated hinges with 15 independently actuated DoF.

The hands include palm cover/pad, knuckles, distal tactile-looking pads, thumb opposition, mirrored left/right geometry. The two-arm rig uses a geometric two-link elbow point calculation with reachable-target clamping and interpolated wrist translation. It is **not** a whole-body IK optimizer and has **no** collision avoidance, gravity, torque control, haptics, fluid solver, soap chemistry or physically evaluated grip force.

## Stages

1. Clear food scraps into the trash.
2. Pre-rinse.
3. Apply detergent with the sponge.
4. Scrub using two animated hands.
5. Rinse off foam.
6. Place dishes, bowls, cutlery onto the drying rack.

State transitions are validated in `simulation-core.js`; an item cannot skip stages. Each episode records timestamps, actions, item state and wrist/joint snapshots and can be downloaded as JSON. A clicked item is prioritized during the next phase; the current phase still processes the whole batch.

## Commands

- `bắt đầu rửa chén`, `tự động` — run entire episode.
- `nhặt rác`, `rửa sơ`, `xà phòng`, `chà cọ`, `xả sạch`, `để ráo`.
- `nắm tay trái`, `mở tay phải`, `đặt lại`, `tiếp theo`.

A microphone can use browser Web Speech API. The API may send audio to a browser-vendor recognition service, so **do not claim voice audio is processed locally**. No audio is retained by this project; episode JSON contains recognized text if voice was used.

## Servo mapping and references

The uHand2 `pyuhand` README identifies axes **1 thumb, 2 index, 3 middle, 4 ring, 5 pinky, 6 wrist**, with `setTargetPercent(...)` in **0=closed to 100=open**. Sink Lab maps channels **1–5** to the respective visual fingers. The virtual wrist XYZ is **not** a validated translation of uHand axis 6. Joint angular limits are qualitative, not measured uHand geometry.

Related references (consulted as concepts; **no code or copyrighted 3D model copied**):
- https://github.com/peteh/pyuhand
- https://github.com/playfultechnology/robotic-hand
- https://github.com/DYBInh2k5/He_thong_Dieu_khien_bang_Cu_chi_Tay
- https://github.com/Akshay6077/Expressive-Robotic-Hand
- https://github.com/Hiwonder
- https://github.com/composo-ai/DishwasherBench (dishwasher-loading / wash evaluation, **not** robotic manual dishwashing).

## Roadmap for engineering-grade 3D

1. Replace the procedural demonstrator with licensed manufacturer GLB/URDF + verified link frames and actual DH/joint specs.
2. Add constrained wrist and fingertip IK, self/environment collision and grasp contact resolution, measured friction and forces (e.g. Rapier/Isaac Lab).
3. Integrate liquid/foam/soil transport if quantitative cleaning metrics are required; particle visuals are not a fluid simulation.
4. Connect to AIRSEAI/LeRobot only after defined data schemas and separate operator-reviewed safety interlocks. **Do not stream simulated servo percentages directly to real hardware**.

## Quality

The GitHub Action `sink-lab.yml` performs Node syntax validation and deterministic unit tests for the workflow and Vietnamese command parser. Browser/graphics output is **not** certified by those tests; manually validate Chrome/Edge/WebGL and mobile view.

## Licence and third-party distribution

Existing repository license remains as-is (Apache-2.0). Three.js is imported at runtime from a pinned external CDN; its own MIT license applies. No external hand mesh assets are bundled.
