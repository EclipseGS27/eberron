# Rebuilding B01

From the repository root, with Blender 4.3.2 and Python 3.10 or newer:

```sh
blender -b --python-exit-code 1 --python assets/source/anim/animate.py -- --all
python3 tools/validate_anims.py
```

Replace `--all` with `--asset ruehnar` to update one model. The batch scripts construct geometry and rigs in memory and now run through the driver. They no longer write intermediate blend files. The driver exports 30 Hz NLA tracks, compacts rigid weights losslessly and updates the three manifests and sidecar. Repeated full builds on the test machine produced matching SHA-256 hashes for all models.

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
