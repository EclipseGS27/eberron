# Rebuilding B01

B01's clips are baked onto **Batch C04's** rebuilds of the A02-A04 models (the art the game ships). From the repository root, with Python 3.13 and `pip install bpy==5.1.2`:

```sh
python assets/source/Batch_C04/build.py              # all 20 models
python assets/source/Batch_C04/build.py ruehnar      # one model
python3 tools/validate_anims.py
```

`Batch_C04/build.py` builds each model, adds B01's extra joints (the heroes' `hand.L/R`, Aaren's `pack`, Rue's `weapon.R`, and the structures' `base`/`detail`/`lever` bones picked by the selectors in `clips_karrnath.py`), then calls `bake()` here. It writes the GLBs, `Batch_C04/manifest.json` and `assets/animation/clips.json`. `animate.py -- --all` forwards to it. The A02-A04 scripts are superseded; running them would overwrite the C04 models. Every clip keys every bone, so a clip never inherits a stale pose from the one before it in Babylon. The C04 turret has no `aim` joint (no clip moves it).

## Editing motion

Use `spec.json` for the section 6 clip contract and the four `clips_*.py` modules for movement. Angles are in degrees in Blender armature axes. The driver conjugates each delta by its rest basis to compensate for roll. Smoothstep segments give clamped easing. A duration of 24 means keys at frames 0 through 24 inclusive. The last sample closes a loop. Baseline sizes and original joint names come from commit eef9b21.

Ground strides use twice the forward excursion between opposite contacts. Hover and flight strides use design speeds. Multiply the clip duration in seconds by world speed and divide by scaled stride length to obtain playback speed. An event can be an integer frame or an object with frame and bone. Keep damage and spawning on simulation ticks.

## Inspecting motion

```sh
cd tools/anim-viewer
npm ci
npm test
npm run dev
```

Visit the Vite address. Select a clip to blend from the current pose. The stride test uses the current locomotion clip or defaults to run. Marks indicate nominal half strides. The paired test starts the griffon dive at Ruehnar's command on frame 10. Select a model to leave a test.

With Vite on port 5173, in a second terminal from the viewer directory:

```sh
npx playwright install chromium
npm run capture
```

Set CHROME to a local Chromium executable to skip the browser download. Capture samples six poses per clip and runs the paired, stride and crowd smoke tests. Set SMOKE=1 to skip the strips.

## Interpretation and limitations

- Assumed world scale 1. Ruehnar conducts with gestures and the griffon follows independently. The scout releases spit. Bone Bastion uses the production pulse.
- The troop meshes carry their shields on the right and weapons on the left. Arm motion follows those assignments. Hero joints use two-weight distance blending around limb pivots. There is no runtime IK.
- Drone body acts as root. Spawn uses scale on the repair drone. Expiry stops at 0.001 to avoid singular child transforms. The projector core and structure details use rotation to respect the channel budget. Prongs stay fixed and the crystal pulse uses spin and tilt.
- See [review notes](REVIEW.md) for remaining art checks. The viewer is a development tool. The crowd test does not establish performance on target hardware.
