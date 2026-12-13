# Animation Design Doc: Karrnath, Talenta, Ruehnar and Aaren
**Fractured Age, animation pass B01.** Status: ready for implementation. Implementer: GPT-6, working as an autonomous agent in this repository.
**Companion documents:** `docs/GDD.md` (gameplay numbers and ability kits), `assets/source/Batch_A0*/README.md` (asset batch notes).

> **How to read this document.** **MUST** means the asset fails acceptance without it. **SHOULD** is expected unless you record a reason in the batch notes. **MAY** is optional polish. Every number here is a starting value. When a number fights the gameplay rules in `GDD.md`, the GDD wins: write down the conflict and keep going.

---

## 1. Goal

Take the 20 prototype models for **Karrnath (Iron Legion)**, **Talenta (Clans of Gatherhold)** and the champions **Ruehnar** and **Aaren** from placeholder sine-wave motion to a complete, readable animation set that the game can use. That means:

1. Every clip the game will ask for exists, under a fixed name (section 6).
2. Each clip reads clearly from the orthographic 3/4 RTS camera at small on-screen sizes.
3. Each clip ships with timing metadata (impact frames, stride length, loop flags), so the simulation and the visuals line up without guessing.
4. Everything is produced by deterministic, re-runnable scripts. Nothing is hand-edited in a GUI and left undocumented.

### 1.1 In scope

| Group | Assets |
|---|---|
| Karrnath troops | `undying_legionary`, `arcbolt_drone`, `augmented_death_knight` |
| Karrnath structures | `ossuary_forge`, `rail_workshop`, `bone_bastion`, `ledger_annex` |
| Talenta troops | `clanspear`, `raptor_scout`, `horncrest_charger` |
| Talenta structures | `hunter_camp`, `raptor_pen`, `beast_enclosure`, `spirit_lodge` |
| Ruehnar kit | `ruehnar`, `griffon` (his companion) |
| Aaren kit | `aaren`, `arcbolt_turret` (Q), `shield_projector` (W), `repair_drone` (E) |

### 1.2 Out of scope (do not do these)

- Other factions and other champions (Vala, Mora, Rook and the rest). Theo is excluded from assets entirely (GDD section 8).
- Remodeling meshes, recoloring, or changing silhouettes. The **only** mesh edits allowed are the rig and weighting changes listed in section 7.
- Particle VFX, shaders, audio. You **do** emit event markers that VFX and audio will hook into later (section 5.4).
- Gameplay code, simulation, networking. The small viewer in section 9.2 is a test tool, not the game client.
- Units that have no model yet (Harmony Technician, Tribal Mender, Tier III units, Mora's forms and so on).

---

## 2. What exists today (audit)

Taken from the committed GLBs (glTF JSON parsed directly) and the generator scripts.

### 2.1 Shared facts

- **Format:** GLB, glTF Y-up, model faces **+Z** (Blender −Y). Origin at ground center. One mesh, one vertex-color material per asset.
- **Authoring:** every rigged asset is built procedurally by a Blender Python script. Clips are made with `rotation_euler` keys only, **9 keys per clip** (t = 0, 1/8 … 1), using sine or `(1−cos)/2` curves. Clips go out through the exporter as NLA tracks (`export_animation_mode='NLA_TRACKS'`) at **30 fps**, and the exporter bakes them to one key per frame.
- **Skinning is rigid:** every vertex has a single bone at weight 1.0. Elbows, knees and shoulders crease or split when bent.
- **Two rig families with different roll conventions:**
  - Hero rig (`build_aaren.py`, `build_rue.py`): bones `root, spine, head, arm.L/R, forearm.L/R, thigh.L/R, shin.L/R`; `align_roll(V((0,-1,0)))`; input coordinates in centimeters through `v(x,y,z) = V((x,-z,y))*.01`.
  - Troop rig (`build_units.py`, `Batch_A03/build.py`): bones `root, chest, head, arm.L/R, fore.L/R, leg.L/R, shin.L/R`; `align_roll(V((0,1,0)))` for non-vertical bones.
  - **Because the rolls differ, the same Euler value does not give the same motion on both rigs.** Check every sign with a test render. Do not assume one.
- **Sides:** `.L` is +X in Blender, which is the character's left when facing −Y. Scripts use `s = +1` for L and `−1` for R.
- **Nothing has hit, death, spawn, stun or channel clips.** No clip carries event or timing metadata.
- **Size:** the exporter writes translation and scale channels for every joint, even though only rotation is authored.

### 2.2 Per-asset audit

| Asset | Joints | Current clips (seconds) | Problems to fix |
|---|---|---|---|
| `aaren` | hero rig, 11 | idle 2.03, run 0.83, cast 1.23 | No basic attack. One generic cast for four abilities. The rear generator has no bone. |
| `ruehnar` | hero rig, 11 | idle 2.03, run 0.83, cast 1.23, attack 0.83 | `cast` and `attack` differ only in `arm.R`. The spear is fused to `forearm.R` (no hand or weapon bone). No spear-form set for the R ultimate. No bard motion. |
| `griffon` | root, neck, head, tail, wing/wingtip.L/R, front/frontlower.L/R, hind/hindlower.L/R (16) | idle 2.03, run 0.83, fly 0.83, dive 1.23 | No takeoff or landing. The dive has no impact moment. No strike for the passive. Fly has no bob. |
| `arcbolt_turret` | base, head | idle 2.03, attack 0.57 | No deploy or expire. Idle yaws `head`, which will fight engine aiming. |
| `shield_projector` | base, core | idle 2.03 | No deploy, pulse or expire. |
| `repair_drone` | body, pod.L/R | idle 1.83, run 0.83 (2 keys, a static pose), repair 0.83 | `run` is a frozen tilt. No spawn or expire. |
| `undying_legionary` | troop rig, 11 | idle 2.03, run 0.83, attack 1.03 | Attack is a slow raise with no clear impact. No death or spawn. |
| `arcbolt_drone` | body, pod.L/R | idle 1.83, run 0.83 (2 keys), attack 0.83 | Same frozen `run`. No recoil read. No death. |
| `augmented_death_knight` | troop rig, 11 | idle 2.03, run 0.83, attack 1.03 | Uses the same motion functions as the legionary, so the vanguard has no weight. No shield clip for its 12 s self-shield. |
| `clanspear` | troop rig, 11 | idle 2.03, run 0.83, attack 1.03 | Uses the Karrnath soldier function unchanged, so there is no Talenta motion identity. The spear attack swings instead of thrusting. |
| `raptor_scout` | root, neck, head, jaw, tail1, tail2, thigh/shin/foot.L/R (12) | idle 2.03, run 0.77, attack 0.90 | The GDD calls it a ranged skirmisher, but the attack is a bite (see open question Q2). No death. |
| `horncrest_charger` | root, neck, head, tail, front/frontlower.L/R, hind/hindlower.L/R (12) | idle 2.03, run 0.83, attack 1.07 | No charge locomotion for its charge-slow. No death. |
| 8 structures | none | none | Static. No production pulse feedback. |

---

## 3. Gameplay constraints that drive animation

These come from `GDD.md`. Animation timing **MUST** respect them.

- **The simulation owns time.** It ticks at 20 Hz. Clips are presentation only. Damage, healing and spawning happen on sim ticks, never on clip events. The README already says: *do not use clip duration as the authoritative damage trigger.*
- **No root motion.** All locomotion clips run in place. The simulation moves the entity. The engine scales playback speed so feet don't slide (section 5.2).
- **Telegraphs:** major attacks show ground rings at least 0.5 s ahead. Artillery has a 0.8 s telegraph. Ultimates have 1–1.5 s wind-ups. Wind-up poses must be readable for that whole window, so the engine may hold or slow the anticipation pose.
- **Scale and performance:** up to 240 troops plus heroes on screen, 60 FPS target. Troops get a small clip set. Hit reactions for ordinary troops are a shader flash, not a clip.
- **Camera:** orthographic, elevated 3/4 view. Troops are roughly 40–80 px tall at 1080p. Faces and fingers can't be seen. Read comes from silhouette, arm arcs and body lean.

### 3.1 Reference timings (GDD section 6, level 1)

| Asset | Role | Attack interval | Move speed (world u/s) |
|---|---|---:|---:|
| `undying_legionary` | Infantry (heavy) | 1.0 s | 3.0 |
| `arcbolt_drone` | Skirmisher | 0.9 s | 3.4 |
| `augmented_death_knight` | Vanguard | 1.4 s | 2.4 |
| `clanspear` | Infantry | 1.0 s | 3.45 (+15%) |
| `raptor_scout` | Skirmisher | 0.9 s | 4.08 (+20%) |
| `horncrest_charger` | Vanguard | 1.4 s | 2.4 |
| `aaren`, `ruehnar` | Champion | assume 1.0 s ranged | 4.4 (Rue in spear form: 5.5) |

**Rule:** an attack clip's `impact` event **MUST** fall at or before 45% of the shortest attack interval, and the whole one-shot **MUST** be no longer than that interval. The engine plays the clip once per sim attack and sets `speedRatio` so that the `impact` lands on the sim's damage tick.

---

## 4. Motion language

### 4.1 Global

- Push poses about 20–30% further than "realistic". Big arcs, clear anticipation, 2–3 frame holds on impact, quick recovery.
- Keep the silhouette open at the key pose. Weapons and limbs should stand clear of the torso from the camera angle (pitch about 55°, yaw 45°).
- Use eased curves (Bezier, auto-clamped), not the current linear sine sampling. Add overlap on chains such as tails, griffon wings and neck-to-head, with a 1–3 frame delay down the chain.
- Loops **MUST** be seamless: the last frame equals the first, and the curve direction matches across the seam.
- Every one-shot starts within 10° per bone of `idle` frame 0 and ends there too (death excepted), so 0.1–0.15 s crossfades look clean.

### 4.2 Karrnath: Iron Legion

Magitech undead. **Mechanical, disciplined, heavy.**
- Poses snap from key to key with short holds. Little or no follow-through, as if the joints were servo-locked.
- Gait is stiff and upright, with exact even cadence. Units should read as marching in formation; the engine adds per-unit phase offsets.
- Idle is near-motionless "standby" with a small mechanical twitch on the head or gem every 2 s. No breathing.
- Death is a mechanical failure: the body locks, then collapses in rigid segments (knees, then chest, then head), with no ragdoll softness.

### 4.3 Talenta: Clans of Gatherhold

Beasts and clan warriors. **Momentum, springy, forward-leaning** (Pack Momentum passive).
- Locomotion bounces visibly (root rotation pitch, and head counter-motion on beasts). Tails and heads follow through.
- Attacks lunge forward with the whole body before snapping back.
- Idle feels alive: weight shifts, beast heads scanning, tail sway.
- Death is a stagger and fall with a settle bounce.

### 4.4 Aaren: Artificer

Precise tinkerer. The left-forearm **gauntlet** (the cyan disc on `forearm.L`) is the focus of every action. Deploys are a purposeful toss, plant or launch. Idle includes a small gauntlet-check gesture. The R ultimate is a confident two-arm "power up the network" pose.

### 4.5 Ruehnar: Lore Bard

Two stances:
- **Bard stance (default):** rhythmic, theatrical, conducting. The free left hand makes sweeping gestures. The spear (right hand) is held upright like a staff and keeps time. Casts look like performance.
- **Spear stance (R, Spear of Resolve, 12 s):** low, wide, martial. Two-handed spear grip, fast thrusts, a wide sweep for Q.

### 4.6 Griffon

A proud raptor-lion. In the air it is buoyant with big wingbeats. On the ground it is a cat-like prowl. The dive is a dramatic fold-and-plunge with a clear impact.

---

## 5. Runtime contract (what the engine relies on)

### 5.1 Clip naming and playback

- Clip names are lowercase `snake_case`. Each glTF animation name becomes a Babylon `AnimationGroup` with that exact name.
- The engine stops all autoplay groups on load. It then plays clips by name, with `loop = true` for clips marked `loop` in the sidecar and play-once for the rest. One-shots fall back to `idle` (or the current stance's idle), except death, which holds its last frame until the entity is pooled.
- **Existing clip names MUST keep working:** `idle`, `run`, `attack`, `cast`, `fly`, `dive`, `repair`. You may change their content. Do not remove or rename them.

### 5.2 Locomotion scaling

Every locomotion clip (`run`, `charge`, `spear_run`, the griffon's `run`/`fly`, drone `run`) **MUST** record `strideLength` in the sidecar: model-space units the character travels per full cycle with no foot sliding. Measure it from foot-bone world positions during ground contact, or set it by design for hovering units. The engine computes:

```
speedRatio = simSpeed / (strideLength * worldScale / clipDuration)
```

Author each cycle so that `speedRatio` lands between 0.8 and 1.25 at the GDD speeds and the expected `worldScale`. Record the `worldScale` you assumed (default 1.0) in the sidecar `meta`.

### 5.3 Stances (Ruehnar only)

Clips prefixed `spear_` are a full alternate set. While a champion is in a stance, the engine resolves `idle` → `spear_idle`, `run` → `spear_run`, `attack` → `spear_attack`, and Q → `spear_q`. If a `spear_` clip is missing, the engine falls back to the base clip. Stance-change clips are `cast_r` (enter) and `spear_end` (exit).

### 5.4 Event sidecar (MUST)

glTF has no animation events, so write one JSON file per animation pass: **`assets/animation/clips.json`**.

```json
{
  "meta": { "fps": 30, "worldScaleAssumed": 1.0, "generator": "assets/source/anim/animate.py", "version": "B01" },
  "assets": {
    "undying_legionary": {
      "clips": {
        "idle":   { "frames": 60, "loop": true },
        "run":    { "frames": 24, "loop": true, "strideLength": 2.1 },
        "attack": { "frames": 24, "loop": false, "events": { "windup": 4, "impact": 10, "recover": 16 } },
        "death":  { "frames": 30, "loop": false, "events": { "ground": 22 } },
        "spawn":  { "frames": 18, "loop": false }
      }
    }
  }
}
```

- Event values are **frame indices at 30 fps from 0**. The engine converts them to normalized time.
- Standard event names (use only what applies):

| Event | Meaning |
|---|---|
| `windup` | Start of the anticipation pose. The engine may hold here to match a telegraph. |
| `impact` | Melee contact moment. |
| `release` | A projectile, spell or note leaves the character. |
| `deploy` | A gadget leaves the hand or lands. |
| `command` | Rue signals the griffon. |
| `stance_on`, `stance_off` | Stance switch. |
| `activate` | Ultimate effect starts. |
| `shield_on` | Vanguard self-shield visual. |
| `footstep_l`, `footstep_r` | Ground contact (beasts may use `footstep`). |
| `ground` | A dying body hits the ground. |
| `recover` | Earliest frame the engine may crossfade out. |

- Each event that has a natural source point **SHOULD** also name the bone the VFX attaches to: `"release": { "frame": 9, "bone": "forearm.L" }`. A plain integer is also valid when no bone is needed.
- Keep each batch manifest's `animations` array (`assets/source/Batch_A0*/manifest.json`) in sync with the real clip list.

### 5.5 Technical budgets

| Item | Limit |
|---|---|
| fps | 30, baked one key per frame on export |
| Joint influences | max 4 per vertex (Babylon) |
| Joints | heroes ≤ 20, troops ≤ 16, griffon ≤ 20, deployables ≤ 5, structures ≤ 6 |
| Channels | rotation only, except: `root` translation on heroes, troops and the griffon (bob and settle); `root` or base scale on deployables, for deploy and expire only |
| File size | each GLB ≤ 1.6× its current size; heroes ≤ 1.2 MB |
| Triangles | unchanged (±0) unless section 7 allows a split |
| Root drift | root X/Z translation at the end of any loop within ±0.005 of the start; no net travel in any clip |

---

## 6. Clip specification per asset

Frame counts are at 30 fps. **P1** is needed for the first playable slice (Karrnath vs Talenta with Aaren, GDD section 14), **P2** completes the launch set, **P3** is polish. Key poses describe the intent. You choose exact angles, then check them in the viewer.

### 6.1 Aaren (`aaren.glb`)

| Clip | P | Frames | Loop | Events | Key poses / intent |
|---|---|---:|:-:|---|---|
| `idle` | P1 | 60 | ✓ | | Relaxed stance, slight breathing on spine. Around f30, lifts the left gauntlet a little and glances at it. |
| `run` | P1 | 22 | ✓ | footstep_l/r | Forward lean of about 12°. Arms pump, left gauntlet held a bit higher. Root bob 0.03. |
| `attack` | P1 | 24 | | windup 3, release 9 (forearm.L), recover 15 | Basic ranged bolt. Left arm punches forward, palm out, with a short recoil, while the right arm pulls back. |
| `cast` | P1 | 36 | | release 16 | **Kept for compatibility:** a generic cast, used if a specific cast is missing. Clean up the existing motion. |
| `cast_q` | P1 | 30 | | windup 4, deploy 14 (forearm.R) | Arcbolt Turret: underhand toss forward and to the right, following through on the toss. |
| `cast_w` | P1 | 30 | | windup 6, deploy 16 (root) | Shield Projector: half-kneel, slapping the emitter into the ground with the right hand. |
| `cast_e` | P1 | 24 | | deploy 10 (spine) | Repair Drone: reach over the shoulder to the backpack, then flick the drone toward the target ally. |
| `cast_r` | P2 | 40 | | windup 6, activate 24 (spine) | Tapestry Array: crouch, then rise with both arms up and out, gauntlet glowing; the generator pack "spins up" (see section 7). |
| `hit` | P2 | 10 | | | Upper-body flinch back. |
| `stun` | P2 | 30 | ✓ | | Slumped, head lolling. |
| `death` | P2 | 40 | | ground 26 | Staggers, drops to knees, falls forward onto the right side. |
| `spawn` | P2 | 24 | | | Starts crouched, stands up, checks the gauntlet. |
| `channel` | P2 | 30 | ✓ | | Anchor capture (4 s): gauntlet held out toward the anchor, steady pulse. |
| `victory` | P3 | 45 | | | Fist pump with the gauntlet. |

### 6.2 Aaren deployables

| Asset | Clip | P | Frames | Loop | Events | Intent |
|---|---|---|---:|:-:|---|---|
| `arcbolt_turret` | `deploy` | P1 | 18 | | | Unfolds from a collapsed pose and pops up (root scale 0.2 → 1.08 → 1.0). |
| | `idle` | P1 | 60 | ✓ | | Small head pitch scan. **No yaw on `head`**: aiming belongs to the engine through the new `aim` bone (section 7). |
| | `attack` | P1 | 16 | | release 3 (head) | Sharp recoil back, returns by f12. |
| | `expire` | P1 | 15 | | | Folds and shrinks to 0. |
| `shield_projector` | `deploy` | P1 | 15 | | | Slams into place, prongs flex outward. |
| | `idle` | P1 | 60 | ✓ | | Core keeps its spin (existing), plus a gentle bob. |
| | `pulse` | P2 | 12 | | release 4 (core) | Played when an ally takes the shield: the core jumps up and flares. |
| | `expire` | P1 | 12 | | | Core slows, the unit sinks. |
| `repair_drone` | `spawn` | P1 | 12 | | | Launches upward from the backpack position (scale and bob). |
| | `idle` | P1 | 54 | ✓ | | Hover bob, pods wobbling out of phase. |
| | `run` | P1 | 24 | ✓ | strideLength (design value) | **Replace the 2-key static clip.** Forward tilt of about 15°, pods trailing, bob. |
| | `repair` | P1 | 24 | ✓ | release 6 (body) | Leans toward the target, pods pulse in and out. The engine draws the beam from `body`. |
| | `expire` | P1 | 12 | | | Sputters and shrinks. |

### 6.3 Ruehnar (`ruehnar.glb`)

**Bard stance**

| Clip | P | Frames | Loop | Events | Key poses / intent |
|---|---|---:|:-:|---|---|
| `idle` | P2 | 60 | ✓ | | Spear upright in the right hand like a staff. The left hand taps out a slow rhythm; head sways on the beat. |
| `run` | P2 | 22 | ✓ | footstep_l/r | Spear angled forward, left arm pumping. |
| `attack` | P2 | 24 | | windup 3, release 9 (forearm.L) | Basic ranged "note": a sharp left-hand flick, as if conducting a downbeat. **Replace** the current clip, which only differs from `cast` in one arm. |
| `cast` | P2 | 36 | | release 16 | Compatibility generic cast. |
| `cast_q` | P2 | 30 | | windup 5, release 14 (forearm.L) | Lore's Refrain (cone of 6): wide sweep of the left arm from right to left, chest open, head back as if singing. |
| `cast_w` | P2 | 30 | | release 15 (forearm.L) | Inspiring Ballad (heal an ally): left hand extended, palm up, toward the target; spear tilts toward them. |
| `cast_e` | P2 | 24 | | command 10 (weapon.R) | Griffon Dive: points the spear at the target area. This is the cue for the griffon's `dive`. |
| `cast_r` | P2 | 36 | | windup 6, stance_on 24 | Spear of Resolve: twirls the spear overhead (weapon.R spins about 360°), then drops into the low spear guard. Ends exactly on `spear_idle` frame 0. |
| `hit` | P2 | 10 | | | Flinch. |
| `stun` | P2 | 30 | ✓ | | Dazed, leaning on the spear. |
| `death` | P2 | 40 | | ground 26 | Drops to one knee on the spear, then topples. |
| `spawn` | P2 | 24 | | | Spear plants with a flourish. |
| `channel` | P2 | 30 | ✓ | | Hums with the spear planted, left hand raised. |
| `victory` | P3 | 45 | | | Raises the spear and bows. |

**Spear stance** (active for 12–15 s. Movement +25%. W and E keep using `cast_w` and `cast_e`.)

| Clip | P | Frames | Loop | Events | Key poses / intent |
|---|---|---:|:-:|---|---|
| `spear_idle` | P2 | 40 | ✓ | | Low wide stance, two-handed grip with the tip forward, small weight shifts. |
| `spear_run` | P2 | 18 | ✓ | footstep_l/r | Aggressive lean, spear level and pointed forward. Authored for 5.5 u/s. |
| `spear_attack` | P2 | 22 | | windup 3, impact 8, recover 14 | Lunging thrust with a twist on the recovery, reading as a cleave. |
| `spear_attack_b` | P3 | 22 | | impact 8 | Alternate: rising diagonal slash. The engine alternates a/b. |
| `spear_q` | P2 | 26 | | windup 5, impact 12 | Spear sweep: a 270° horizontal arc at hip height. |
| `spear_end` | P2 | 12 | | stance_off 8 | Returns to the bard upright hold. Ends on `idle` frame 0. |
| `attack` | | | | | The existing name stays the bard-stance basic attack (section 5.3 handles the remap). |

### 6.4 Griffon (`griffon.glb`)

A persistent companion with no HP in the GDD. **No death clip.** It disappears with Rue (`despawn`) and comes back with him (`spawn`).

| Clip | P | Frames | Loop | Events | Intent |
|---|---|---:|:-:|---|---|
| `idle` | P2 | 60 | ✓ | | Seated or standing, wings folded and settling, head scanning, tail flick. |
| `run` | P2 | 24 | ✓ | footstep | Ground prowl that follows Rue, with a cat-like spine. |
| `fly` | P2 | 24 | ✓ | | Full wingbeats, `wingtip` lagging `wing` by 2–3 frames, root bob ±0.06 synced to the downstroke. |
| `takeoff` | P2 | 20 | | | Crouch, then a big downstroke as the legs extend. Ends on `fly` frame 0. |
| `land` | P2 | 20 | | footstep 12 | Wings flare, legs reach, settles. Ends on `idle` frame 0. |
| `dive` | P2 | 36 | | windup 6, impact 22, recover 30 | Griffon Dive: wings fold (f0–10), plunge with talons forward (f10–22), **impact** with wings snapping open (f22), pulls up (f22–36). The engine flies the arc; the clip stays in place. |
| `strike` | P2 | 18 | | impact 8 | Passive companion strike (internal cooldown 6 s): quick lunge and peck or talon swipe. |
| `spawn` / `despawn` | P3 | 18 / 18 | | | Swoops in or flies off upward (root translation Y allowed). |

### 6.5 Karrnath troops

Troops get **no `hit` clip**; the engine flashes them. Death clips stay short so the bodies can be pooled.

| Asset | Clip | P | Frames | Loop | Events | Intent |
|---|---|---|---:|:-:|---|---|
| `undying_legionary` | `idle` | P1 | 60 | ✓ | | Standby. Shield up, sword low, head twitch around f40. |
| | `run` | P1 | 24 | ✓ | footstep_l/r | Stiff upright march, even cadence, minimal arm swing. |
| | `attack` | P1 | 24 | | windup 4, impact 10, recover 16 | Sharp overhand chop that **snaps** to the impact pose, holds 3 frames, then retracts. |
| | `death` | P1 | 30 | | ground 22 | Locks up, then knees, chest and head collapse in rigid stages. |
| | `spawn` | P1 | 18 | | | Rises out of a crouch with a mechanical "boot-up" head snap. |
| `arcbolt_drone` | `idle` | P1 | 54 | ✓ | | Hover bob, pods ticking in mechanical increments. |
| | `run` | P1 | 24 | ✓ | strideLength (design value) | **Replace the 2-key clip.** Tilted forward about 15°, bob, pods trailing. |
| | `attack` | P1 | 21 | | release 7 (pod.L), release_b 9 (pod.R) | Alternating pod recoil: left, then right. |
| | `death` | P1 | 24 | | ground 18 | Sputter, spin about 180°, and drop. Root translation down to Y ≈ 0 is allowed. |
| | `spawn` | P2 | 15 | | | Power-on: drops in and stabilizes. |
| `augmented_death_knight` | `idle` | P1 | 60 | ✓ | | Heavier standby with shoulders squared. |
| | `run` | P1 | 30 | ✓ | footstep_l/r | Heavy stride. Slower cycle than the legionary, with root dip on each contact. |
| | `attack` | P1 | 36 | | windup 6, impact 17, recover 26 | Big two-stage overhead cleave with a long, readable anticipation. |
| | `shield` | P1 | 24 | | shield_on 10 | Self-shield every 12 s: braces the shield forward, chest gem flares (engine VFX). |
| | `death` | P1 | 40 | | ground 30 | Falls forward like a toppled machine. |
| | `spawn` | P2 | 24 | | | Stamps forward into stance. |

### 6.6 Talenta troops

| Asset | Clip | P | Frames | Loop | Events | Intent |
|---|---|---|---:|:-:|---|---|
| `clanspear` | `idle` | P1 | 60 | ✓ | | Weight shifts, spear butt grounded, head looks around. |
| | `run` | P1 | 22 | ✓ | footstep_l/r | Springy lean of about 15°, spear carried at an angle, visible bounce. |
| | `attack` | P1 | 24 | | windup 3, impact 9, recover 15 | **Thrust** (not the current swing): the whole body lunges forward, then snaps back. |
| | `death` | P1 | 30 | | ground 20 | Stagger back, fall, settle bounce. |
| | `spawn` | P2 | 18 | | | Leaps in with a war-cry pose. |
| | `sprint` | P3 | 18 | ✓ | footstep_l/r | Pack Momentum lean. The engine swaps to it while the +15% buff is active. |
| `raptor_scout` | `idle` | P1 | 60 | ✓ | | Bird-like head snaps, tail sway, a weight-shift hop around f40. |
| | `run` | P1 | 20 | ✓ | footstep_l/r | Long-legged sprint, horizontal spine, counter-balancing tail. |
| | `attack` | P1 | 24 | | windup 3, release 9 (head) | **Pending open question Q2.** Default: a snap-lunge with the head jutting forward and the jaw opening; `release` spawns a short barbed-spit projectile. |
| | `death` | P1 | 30 | | ground 18 | Topples sideways, legs kick once. |
| | `spawn` | P2 | 15 | | | Bursts forward from a crouch. |
| `horncrest_charger` | `idle` | P1 | 60 | ✓ | | Snorts with a head toss, tail swish, foot paw around f45. |
| | `run` | P1 | 30 | ✓ | footstep | Heavy four-legged trot (diagonal pairs). |
| | `charge` | P1 | 20 | ✓ | footstep | Head lowered with horns forward, gallop. Used for the charge that slows enemies 30%. |
| | `attack` | P1 | 36 | | windup 8, impact 18, recover 28 | Rear back, then a huge head gore and toss. |
| | `death` | P1 | 45 | | ground 32 | Front legs buckle, then rolls onto its side. |
| | `spawn` | P2 | 24 | | | Stomp and bellow. |

### 6.7 Structures (P3)

Construction rise, sell and fade are done **in the engine** (clip-plane reveal or scale), not as clips. Structures are protected from attack, so they have no damage states.

Each structure gets a minimal rig (section 7) and two clips:
- `idle`: an ambient loop of 90–120 frames.
- `produce`: a 30-frame one-shot with `release` at frame 18. The engine plays it on each 20 s reinforcement pulse.

| Structure | Faction | Moving parts (find them in the generator helpers `banner`, `jewel`, `gem`, `fence`, `tent`) | `idle` | `produce` |
|---|---|---|---|---|
| `ossuary_forge` | Karrnath | Top crystal, side vent stacks | Crystal bob and slow spin | Crystal rises and spins fast, vents jolt |
| `rail_workshop` | Karrnath | Banners, gantry or crystal | Banner sway | Gantry or crystal slides out and back |
| `bone_bastion` | Karrnath | Gate or ribs, jewels | Jewel pulse (scale on a jewel bone) | Ribs flex open, then close |
| `ledger_annex` | Karrnath | Jewel or crystal | Slow spin | Spin burst |
| `hunter_camp` | Talenta | Banner | Wind sway | Banner snap |
| `raptor_pen` | Talenta | Gate or fence section | Rattling fence | Gate swings open, then shut |
| `beast_enclosure` | Talenta | Gate | Strain or creak on the gate | Gate swings open |
| `spirit_lodge` | Talenta | Totem or banner | Totem sway | Totem shudder |

---

## 7. Allowed rig and mesh changes

Change only what is listed here. **Never rename, remove or reorder existing joints, and never move the existing bind pose.**

| Asset | Change | Why |
|---|---|---|
| `ruehnar` | Add `hand.L` and `hand.R` (children of `forearm.*`, wrist to knuckles) and `weapon.R` (child of `hand.R`, along the spear shaft, head at the grip). Re-assign the spear's vertices from `forearm.R` to `weapon.R`, and hand vertices to `hand.*`. | Spear twirl, two-handed grip, thrusts. |
| `aaren` | Add `hand.L` and `hand.R`. Add `pack` (child of `spine`) and move the rear generator vertices onto it (`# rear generator` block in `build_aaren.py`). | Gauntlet poses and the ultimate spin-up. |
| `arcbolt_turret` | Insert an `aim` bone between `base` and `head`. It has **no keys in any clip**, because the engine writes yaw onto it. | Engine target tracking without fighting the idle clip. |
| Hero rigs (both) | **SHOULD:** smooth skinning at shoulder, elbow, hip and knee. Blend weights across a band of about 4 cm around each joint, max 2 influences. Implement it in the generator's `add()` path, not by hand. | Removes the joint cracks visible in bends. |
| Troops | **MAY:** add `hand.R` / weapon bone on `clanspear` to get a cleaner thrust. Rigid skinning stays, since they are segmented parts and it reads fine at troop scale. | |
| Structures | Add 1–4 bones on the moving parts in section 6.7. Use the `bone=` argument that the helpers already accept, and call `bones(spec)` before `finish()`. | Ambient and produce clips. |

Triangle counts stay exactly the same. Moving vertices between bones adds no geometry.

---

## 8. Pipeline

### 8.1 Layout to create

```
assets/source/anim/
  animlib.py        # pose/keyframe DSL shared by all clips (pure helpers, no scene I/O)
  clips_heroes.py   # aaren, ruehnar, griffon
  clips_gadgets.py  # arcbolt_turret, shield_projector, repair_drone
  clips_karrnath.py # undying_legionary, arcbolt_drone, augmented_death_knight, Karrnath structures
  clips_talenta.py  # clanspear, raptor_scout, horncrest_charger, Talenta structures
  animate.py        # driver: build rig -> clear old actions -> author clips -> NLA -> export -> sidecar
assets/animation/clips.json           # event sidecar (section 5.4)
assets/previews/anim/<asset>.png      # per-asset contact strip, one row per clip, ~6 frames each
tools/validate_anims.py               # pure-Python GLB + sidecar validator (no Blender)
tools/anim-viewer/                    # Vite + Babylon test page (section 9.2)
```

### 8.2 How animation gets built

1. **The generators stay the source of truth for mesh and rig.** Make the section 7 rig changes inside the existing generator scripts. Change their output to a scratch build folder (for example `assets/source/_build/`, git-ignored) instead of the script folder.
2. **`animate.py` owns all clips.** For each asset it runs or imports the generator output, deletes every existing action and NLA track, builds the clips with `animlib`, pushes each one to its own NLA track named after the clip, and exports to `assets/models/<asset>.glb`. It then writes `clips.json` and updates the batch manifest's `animations` list.
3. **The `animlib` DSL** SHOULD look roughly like this:
   ```python
   clip("attack", frames=24, loop=False, events={"windup":4, "impact":10, "recover":16})
   key(0,  {"arm.R": (0, 0, 0)}, ease="auto")
   key(4,  {"arm.R": (-110, 10, 0), "chest": (0, -20, 0)})   # degrees, bone-local XYZ
   key(10, {"arm.R": (45, 0, 0),   "chest": (8, 25, 0)}, hold=3)
   mirror("L", "R")   # helper for symmetric cycles with a half-cycle phase offset
   ```
   Requirements: Bezier interpolation with auto-clamped handles; `hold=` duplicates a key; loop helpers force the last frame to equal the first; optional `root_loc` for allowed translation; per-rig sign tables, so the same intent means the same motion on the hero rig and the troop rig (see section 2.1).
4. **Export:** use the same exporter call as today (`export_animation_mode='NLA_TRACKS'`, 30 fps). Turn on the exporter's animation-size optimization in the pinned Blender version so that constant translation and scale channels are dropped. Confirm the result with the validator.
5. **Determinism:** no unseeded randomness. Running `animate.py` twice must give GLBs that load the same way (same clip names, same key counts, values equal within 1e-5).
6. **Blender version:** the scripts use `color_attributes` and `export_animation_mode`, so they need Blender 4.x. Record the exact version you used in `assets/source/anim/README.md`, along with the single command to rebuild everything:
   ```bash
   blender -b --python assets/source/anim/animate.py -- --all
   ```
   It should also accept `--asset ruehnar` to rebuild one asset.

---

## 9. Validation

### 9.1 Automated (`tools/validate_anims.py`, MUST pass)

For every in-scope GLB:
- Joint names match the pre-pass list plus only the bones allowed in section 7.
- Triangle count matches the manifest.
- Every clip listed in section 6 at the current priority exists. No extra unlisted clips.
- Duration matches the sidecar `frames` (±1 frame).
- Loop clips: the first and last frame of every channel are equal within 1e-3 (quaternion dot ≥ 0.9999).
- One-shots: the first and last frames are within 10° per bone of the stance's idle frame 0 (`spear_idle` for `spear_*` clips). Exceptions are checked against what section 6 says the clip ends on: `death`, `spawn`/`deploy` (start pose free), `expire`/`despawn` (end pose free), `cast_r` and `spear_end` (stance switches), and `takeoff`/`land` (end on `fly`/`idle` frame 0).
- Channel rules from section 5.5: translation and scale only where allowed; no net root travel.
- Every event frame falls inside the clip. For basic-attack clips (`attack`, `attack_b`, `spear_attack*`) on assets listed in section 3.1, `impact`/`release` is ≤ 45% of the attack interval and the clip is no longer than that interval.
- `strideLength` is present on every locomotion clip.
- File size budget is respected.
- The sidecar and the batch manifests agree with the GLB.

Exit code is non-zero on any failure, and the report is printed as a table.

### 9.2 Visual (`tools/anim-viewer/`)

A minimal Vite + TypeScript + Babylon.js page. Not the game.
- Orthographic camera at the game angle (pitch 55°, yaw 45°, configurable), and a ground grid at 1 unit.
- An asset picker, a clip list read from `clips.json`, play/pause/step, a speed slider, a 0.12 s crossfade test between any two clips, and event markers drawn on the timeline.
- A **locomotion test**: moves the model at the GDD speed with the computed `speedRatio`, with footprints drawn so you can see sliding.
- A **crowd test**: 120 legionaries plus 120 clanspears playing `run` with random phase offsets, showing FPS. This is a smoke test, not a benchmark.
- A Playwright script captures the contact strips into `assets/previews/anim/`.

### 9.3 Review checklist per asset

Write this into `assets/source/anim/REVIEW.md`, one section per asset, with ✓ or a note for each item:
1. It reads at troop scale from the game camera, judged on the contact strip at 50% zoom.
2. Locomotion shows no visible foot sliding at the GDD speed.
3. Impact poses hold and look heavy (Karrnath) or springy (Talenta).
4. Crossfades from and to idle don't pop.
5. Nothing passes through the body (spear through head, wings through body) at key poses.
6. Faction motion language matches section 4.

---

## 10. Acceptance criteria

The pass is accepted when:
1. `tools/validate_anims.py` passes for all 20 assets at the target priority.
2. Contact strips exist for every rigged asset, and `REVIEW.md` has no open ✗ items at P1/P2.
3. The viewer loads every GLB with no console errors, plays every clip, and the crowd test runs.
4. One command rebuilds everything from scratch, and the result passes validation.
5. The batch READMEs carry a short "B01 animation" note listing what changed and any known limits.

---

## 11. Work order

Commit after each step. Each commit message names the assets it touches.

| Step | Content | Exit check |
|---|---|---|
| 0 | `animlib`, `animate.py` skeleton, validator, viewer. Re-export the **current** clips through the new pipeline unchanged. | The validator runs. The viewer shows the old clips. |
| 1 | **Aaren and the three gadgets** at P1 (they are in the first playable slice). | Validated, strips captured. |
| 2 | **Karrnath and Talenta troops** at P1. | Validated, crowd test runs. |
| 3 | **Ruehnar and the griffon** at P2, including the rig changes and the spear stance. | Validated; `cast_e` → griffon `dive` sync shown in the viewer. |
| 4 | Remaining P2 clips for all assets, plus hero smooth skinning. | |
| 5 | Structures and other P3 polish. | |

When unsure, choose **readability over subtlety** and **the GDD over this document**, and record the decision in `REVIEW.md`.

---

## 12. Open questions for the owner

Don't stop work for these. Use the stated default and flag it.

| # | Question | Default until answered |
|---|---|---|
| Q1 | The GDD describes Ruehnar as a bard who uses an instrument, but the model carries only a spear. Should an instrument prop be added? | Conduct with gestures only. Reserve a bone name `prop.instrument` but don't create it. |
| Q2 | The GDD calls the raptor scout a skirmisher with "short ranged attacks" (range 5), but the model has no ranged weapon. Spit, thrown darts from an unseen rider, or change the role to melee? | Snap-lunge plus a `release` event for a spit projectile. |
| Q3 | The A04 README says `bone_bastion` produces the Augmented Death Knight, while the GDD names the Obsidian Foundry. Which is the structure of record? | Animate `bone_bastion` as the Death Knight's producer. |
| Q4 | The GDD calls Ruehnar a "mounted support". Does he ever ride the griffon? | No mount animations. The griffon is a follower. |
| Q5 | World scale (model units to logical world units) isn't fixed yet. | `worldScale = 1.0`, stored in the sidecar `meta` so the engine can re-derive `speedRatio`. |
| Q6 | The GDD refers to `3D_ASSET_SPEC.md`, which is not in the repo. | This document is the animation contract until that spec exists. |

---

## Appendix A: Joint reference (before this pass)

```
hero (aaren, ruehnar):     root > spine > head
                           spine > arm.L > forearm.L ; spine > arm.R > forearm.R
                           root > thigh.L > shin.L   ; root > thigh.R > shin.R
troop (legionary, death knight, clanspear):
                           root > chest > head ; chest > arm.* > fore.* ; root > leg.* > shin.*
raptor_scout:              root > neck > head > jaw ; root > tail1 > tail2 ; root > thigh.* > shin.* > foot.*
horncrest_charger:         root > neck > head ; root > tail ; root > front.* > frontlower.* ; root > hind.* > hindlower.*
griffon:                   horncrest layout + root > wing.* > wingtip.*
drones (arcbolt, repair):  body > pod.L, pod.R
arcbolt_turret:            base > head            (B01 adds: base > aim > head)
shield_projector:          base > core
```

## Appendix B: Hero sizes and orientation

- Heroes are about 2.0–2.05 units tall in glTF (feet at Y = 0, hair top at about 2.05). Troops are about 1.5. The griffon's back is at about 1.0.
- Forward is +Z in glTF (−Y in Blender). Character left is +X.
- Hero generator coordinates are in centimeters with Y up and Z forward, and `v()` converts them to Blender space. Use the same convention when placing new bones.
