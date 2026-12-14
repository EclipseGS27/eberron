# Fractured Age | Asset checkpoint
Six original stylized low-poly models, five newly made in this turn plus the existing Aaren. Includes GLB, Blender source, scripts, metadata, actual reimported GLB renders. These are prototype integration assets, not final visual approval.
- Heroes: aaren, ruehnar. Rue carries his spear so his spear transformation is not yet implemented; griffon not included.
- Troops: undying_legionary, raptor_scout. Single-material vertex-color meshes, rigid skinning. Idle/run/attack. Troops currently have no separate death, hit, or walk clips.
- Structures: ossuary_forge, hunter_camp. Static. No construction/damage variants.
Load GLB as asset containers, preserve vertex colors, stop all autoplay groups before playing a named animation. Run/idle loop, attack/cast once; gameplay simulation drives unit translation. Do not use clip duration as authoritative damage trigger. Compute bounds before scaling; standard heroes approx 2 units in imported glTF. The source meshes face Blender -Y, mapping to glTF +Z. Validate in Babylon at the game's actual camera and scale.
All GLBs reimported in Blender and rendered for the preview. GLB schema parsed for triangle counts and animation names. Browser playback, performance and animation quality not accepted yet. Simplified geometry, rigid joints, primitive hair and equipment remain visible limitations.

## B01 animation

Hero hands, generator and spear joints, stance changes, troop attacks and structure pulses. Use the [shared driver](../anim/README.md) for generation. The manifest supersedes prototype clip lists above. See [review notes](../anim/REVIEW.md) for limits on contact and moving parts.
