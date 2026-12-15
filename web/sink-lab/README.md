# YourHand Sink Lab — Bimanual dishwashing browser prototype

A standalone, dependency-free browser visualization inside the AIRSEAI / yourhand repository. It **does not** change AIRSEAI's Isaac Sim, LeRobot, URDF, datasets or robot control code.

## Start locally

Open `web/sink-lab/index.html` in Chrome or Edge. For a local static server:

```sh
python -m http.server 8000
# Visit http://localhost:8000/web/sink-lab/
```

GitHub Pages can serve `/web/sink-lab/` when Pages is configured to publish main/root.

## What works

- First-person sink scene with two animated stylized human hands, dishes, bowls, spoon, chopsticks, faucet, waste bin, soap, drying rack.
- Six mandatory phases: discard scraps → pre-rinse → apply detergent → scrub → rinse → rack.
- Clickable objects, staged changes, progress, timer, score, JSON episode export, resets.
- Typed Vietnamese commands and microphone recognition via the optional browser Web Speech API.
- No account, server, API key or microphone data stored by this app. Browser speech services may process audio according to browser vendor policies.

## Limitations

This is a **2D staged animation**, not physically correct 3D bimanual dexterity, inverse kinematics, force/contact simulation, fluid/soap chemistry, RL training or a robotics benchmark. Clicking an item selects it for visualization; the six-step state machine is intentionally simplified. A future realistic version should use Three.js/WebGPU for visuals, GLB rigged hands, IK, grasp states, a physics/fluid model, and a WebSocket/ROS bridge to the AIRSEAI simulator, with safety interlocks for physical hardware.

## Reference and provenance

The independent browser prototype is inspired by the evaluation/playability goals of [Composo's DishwasherBench](https://github.com/composo-ai/DishwasherBench) (MIT licensed). DishwasherBench is a *dishwasher-loading and machine wash* simulator and is not a source of manual hand-washing dynamics. No DishwasherBench code or assets are copied. YourHand's pre-existing robot stack remains Apache-2.0 licensed.

## Gold/black anthropomorphic hand revision
Original procedural SVG geometry inspired by the user-provided reference photo: mirrored five-digit hands, gold shells, dark pads, visible joints, thumb opposition and animated grasp/scrub poses. The photo is not redistributed. Joint motion is stylized 2D projection, not measured kinematics or a manufacturer CAD model. Selecting an object prioritizes it within a batch phase.
