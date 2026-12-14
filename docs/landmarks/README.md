# Roadside stories

Phase 3E adds scenery to the Fractured Crossing. The landmarks belong to the map and stay on their respective sides when players swap factions. They have no collision, commands or bonuses.

| View | Camera center | Details |
| --- | --- | --- |
| [Western approach](gate.png) | 26, 22 | Karrnath standards and braziers |
| [Eastern approach](east.png) | 126, 23 | Talenta totems, campfires and remains |
| [Abandoned caravan](cart.png) | 63, 24 | Broken wagon, detached wheel, tent and cargo |
| [Shattered shrine](arch.png) | 90, 34 | Ruined arch and red dragonshards |

Screenshots use the opening planning phase with seed 431 and a 1440 × 900 viewport. The scene definitions live in `src/client/render/landmarks.ts`. The static instances use the battlefield renderer's existing chunk culling. To regenerate the checked-in wagon model, run `python tools/scenery/wagon.py` from the repository root with NumPy and trimesh 5.2.5 installed.
