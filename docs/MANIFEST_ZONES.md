# Manifest Zones: design

**Status:** implemented as an **optional rule** (main menu → Optional rules → Manifest Zones; off by default). The first version differs from the design below:

- **Cadence:** 3:00, 7:00, 11:00 and 15:00 (open question 1), 20s warning, 120s open, surge for the last 20s.
- **Sites:** single sites only (north crossing, south crossing, rotunda), no twin fords.
- **Simplified planes:** Risia is just the slows (no bonus against slowed units). Irian is just the heal (no 1 HP floor). Lamannia's miss chance became −30% ranged damage, which is deterministic and easier to read. Daanvi has no shield bonus.
- **Not built yet:** the bot doesn't react to zones (open question in the bot section), and planar ambience is a pitch-shifted horn and bell.
- **Code:** `src/content/planes.ts` (data), `src/sim/manifest.ts` (schedule, tagging, per-second effects), hooks in `combat.ts`, and `npm run simulate -- 24 normal zones` for balance runs.

## Concept

In Eberron, a *manifest zone* is a place where another plane touches the world and its laws leak through. On the Fractured Crossing, every five minutes a plane grows coterminous and a zone tears open somewhere on the field for two minutes. The zone isn't owned by anyone. It changes the rules of the fight inside it, for both armies.

The point is to stop the mid-game from settling into a static push-and-hold. Every five minutes the map gives both players a reason to change plans: send a lane into the zone or away from it, move the champion, time the Keystone, or switch a structure's lane (L). It's the same job Dota's runes, LoL's dragons and Elemental Rift, and WC3's creep camps do: a shared, timed, readable event that both sides can play around.

It's deliberately different from Manifest Anchors:

| | Manifest Anchor | Manifest Zone |
|---|---|---|
| Who interacts | Champions (channel to capture) | Armies (troops fighting inside) |
| Owner | The team that captures it | Nobody: it affects both teams |
| Reward | Gold + a blessing | A local rule change you can exploit |
| Cadence | Every 90s from 1:40 | Every 5:00 (5:00, 10:00, 15:00) |

## Timeline

| Time | Event |
|---|---|
| 4:40 | **Warning** (20s): the plane and the site are announced. A pale sigil and cracks appear on the ground, a minimap ping, a horn, and a row in the Objectives panel ("Fernia grows coterminous: north crossing in 0:20"). |
| 5:00 | **Zone opens** for 120s. |
| 7:00 | Zone closes (fades over 3s, so nobody dies to a cliff edge in the rules). |
| 9:40 / 10:00 | Second zone. It opens with sudden death, so it's the strongest swing. |
| 14:40 / 15:00 | Third zone, open until the 16:00 limit. |

The 20s warning is long enough to re-lane a structure before the next wave (waves are 15s) or walk the champion across the map. Constants go in `src/sim/constants.ts`: `ZONE_FIRST = sec(300)`, `ZONE_INTERVAL = sec(300)`, `ZONE_WARNING = sec(20)`, `ZONE_DURATION = sec(120)`, `ZONE_RADIUS = 7`.

## Placement: random, but fair

"Random" must never mean "on one player's doorstep". Zones only open on **sites that are symmetric between the two teams**:

| Site | Position (sim units) | Notes |
|---|---|---|
| North crossing | (80, 16.5) | Mid-field on the north lane |
| South crossing | (80, 47.5) | Mid-field on the south lane |
| Rotunda | (80, 32) | The ruined rotunda between the lanes; touches neither lane, so it's a champion fight |
| Twin fords (pair) | (62, 16.5) + (98, 16.5), or the same on the south lane | Two half-radius zones of the **same plane**, mirrored, one on each side of the centre |

The site is picked with `state.rng` (deterministic, the same for both clients in lockstep). The same site isn't used twice in a row. The zone is fixed where it opens; it doesn't follow the front line. If a lane's front has moved far from the centre, that lane's zone matters less, and that's fine: the losing side sees a fight it can win, and the winning side has a reason to push into it.

## The planes

Each zone is one of the thirteen planes. Eight are in the first version. Each changes **one or two rules** that can be read at a glance and that favour some armies over others, so that the right reaction depends on your build. All effects apply to troops and champions inside the radius, **both teams**, and never to structures.

| Plane | Name in game | Effect inside the zone | Who it favours | Colour |
|---|---|---|---|---|
| **Fernia**, the Sea of Fire | Burning Ground | Everything inside takes 18 fire damage/s; **damage dealt +20%** | Short, brutal fights; tanky melee (Colossus, Horncrest) | Orange-red |
| **Risia**, the Plain of Ice | Frozen Ford | Move speed −35%, attack speed −20%; **stunned or slowed units take +30% damage** | Ranged lines and artillery; slows (Spear Wall, Mabar) | Ice blue |
| **Irian**, the Eternal Day | Dawnlight | Heal 2% of max HP per second; **no unit can drop below 1 HP for its first 2s in the zone** | Whoever fights longer: high-HP armies, healers | White-gold |
| **Mabar**, the Endless Night | Gloom | Attack range −30% (min 1.5); **20% lifesteal** for everyone | Melee rushes; flankers diving artillery | Violet-black |
| **Shavarath**, the Battleground | Warfield | Damage dealt **and** taken +25%; every kill inside gives +3 gold to the killer's owner | Whoever has the bigger army right now | Steel red |
| **Lamannia**, the Twilight Forest | Overgrowth | Ranged attacks from inside miss 30% of the time; troops regenerate 1.5% HP/s while not attacking | Melee; beasts (Raptors, Tyrant) | Green |
| **Daanvi**, Perfect Order | Lawful Ground | No slows or stuns can be applied; shields absorb 50% more; damage-type multipliers are flattened halfway to 1.0 | Armies that lose the counter matchup; punishes stun-heavy builds | Brass |
| **Thelanis**, the Faerie Court | Fey Bargain | Champions inside gain +40% ability damage; each troop that dies inside pays its owner's *opponent* 4 gold | Champion play | Silver-green |

Kept for later (harder to implement or to read): **Xoriat** (troops occasionally attack the nearest unit of either team), **Kythri** (re-rolls one of the eight effects every 20s), **Dal Quor** (units inside can only be targeted from within 4 units), **Dolurrh** (no healing, and troops that die inside rise for 8s as shades on the other side), **Syrania** (no damage at all inside: a 2-minute truce circle).

Plane choice: picked with `state.rng`, never the same plane twice in a match. The **10:00 zone** (the sudden-death one) picks only from the four high-swing planes (Fernia, Shavarath, Mabar, Risia) so it breaks the late-game stalemate instead of prolonging it; Irian and Daanvi only appear at 5:00 or 15:00.

### Coterminous surge

For the last 20s of each zone (1:40 to 2:00), the zone grows **coterminous**: radius +30% and its effect values ×1.5. The ring pulses and the HUD row turns gold. This gives the zone its own climax and keeps players watching it after the first fight.

## Interaction with existing systems

- **Doctrines and passives** are unchanged, but the planes are designed to be read against them. Concussive Shells and Spear Wall slows turn Risia into a kill zone, and Daanvi switches them off. Soul Tithe and Soul Recycling charge faster in Shavarath. Pack Momentum doesn't prime inside Risia (the troops aren't moving freely).
- **Keystones:** Overclock and the Sandworm work normally. Firing the Sandworm into a Fernia zone is the intended combo.
- **Manifest Anchors** keep their own schedule. The anchor circles sit at (80, 25.5) and (80, 38.5), between the lanes and the rotunda. With a radius-7 zone on a lane crossing, the two only graze each other, so they stay separate. A **Rotunda** zone deliberately covers both anchor circles: for those two minutes, champions fight over anchors under the plane's rules (Thelanis's ability boost or Mabar's lifesteal there are the intended champion duels). The rotunda is the only site where this happens.
- **Sudden death** multiplies structure damage only; zones never affect structures. So a zone near a gate is about the troops fighting there, never the gate itself.
- **Time-limit tiebreak:** unchanged.

## Sim design

New file `src/sim/zones.ts`, called in the tick order right after `statuses/zones` (it already exists for ability zones; this is a separate list):

```ts
interface ManifestZone {
  id: number;
  plane: PlaneId;          // 'fernia' | 'risia' | 'irian' | 'mabar' | 'shavarath' | 'lamannia' | 'daanvi' | 'thelanis'
  sites: Vec2[];           // one centre, or a mirrored pair
  radius: number;
  warnTick: number;        // announced
  openTick: number;        // effects start
  surgeTick: number;       // coterminous: radius ×1.3, values ×1.5
  closeTick: number;
}
// MatchState gains: manifestZones: ManifestZone[]; nextZoneTick: number; zoneHistory: { planes: PlaneId[]; lastSite: number }
```

- **Effects as modifiers, not new code paths.** Each plane is a data row in `src/content/planes.ts`: `{ dps?, damageMult?, damageTakenMult?, moveMult?, attackSpeedMult?, rangeMult?, lifesteal?, healPct?, missChance?, noCC?, shieldMult?, flattenTypes?, killGold?, abilityMult? }`. Once per tick, `zones.ts` tags each non-structure entity with the zone it stands in (`e.zone = planeIndex` or −1). The existing multiplier functions (`moveSpeedMult`, `attackSpeedMult` and `dealDamage` in `combat.ts`) read `e.zone`. This adds one lookup per entity, not a second status system.
- **Events:** `zone_warning`, `zone_open`, `zone_surge` and `zone_close`, for the HUD, sounds and minimap.
- **Determinism:** only `state.rng` picks sites and planes; the miss chance in Lamannia also uses `state.rng`. Add the zone state to `stateHash`.
- **Bot:** a Normal or Hard bot reads the upcoming zone at the warning. If the plane favours its army (a simple score from its troop mix against the plane's "favours" tags), it switches one structure to that lane and walks its champion there. Otherwise it avoids sending the champion. Easy bots ignore zones.

## Client design

- **On the field:** a ground decal ring in the plane's colour, with a slow-turning sigil, and one looping particle effect per plane (embers, snow, motes of light, drifting shadow, banners of smoke, leaves, brass glyphs, fey lights). During the warning, the ring is drawn as a dashed outline with no fill. During the surge it pulses. Entities inside get a faint rim tint in the plane colour so you can see who is affected.
- **Minimap:** a coloured circle and a countdown ping at the warning.
- **Objectives panel:** a new row: "**Fernia** · north crossing · 1:12 left", with a tooltip listing the effect, who it favours and the surge.
- **Messages:** "Fernia grows coterminous! The Sea of Fire opens at the north crossing in 20 seconds: damage +20%, everything burns." and a short announce banner when it opens.
- **Sound:** a planar drone per plane (we can layer the existing ambience with a pitch shift as a start), and a horn at the warning.
- **Help page:** a "Manifest Zones" section with the plane table.

## Tests

- Zones open at 5:00, 10:00 and 15:00, and their warnings come 20s earlier.
- Sites are always from the symmetric list, never repeat consecutively, and the same seed gives the same sequence.
- No plane repeats in a match, and the 10:00 zone is always a high-swing plane.
- Each plane's modifier applies inside the radius and not outside, to both teams, and never to structures.
- Anchors overlap an open zone only when it's on the Rotunda site.
- Headless batch: 48 bot matches still end, with average length 10–15 min, and no plane's zone-lane win rate above about 65%.

## Open questions

1. **Cadence.** Five minutes gives only three zones in a 16-minute match. A first zone at 3:00 and then every 4:00 (3:00, 7:00, 11:00, 15:00) would give four, and would land the first one before the first talent pick.
2. **Mirrored pairs or single centre sites?** Single sites make more dramatic fights; pairs are fairer when one lane is already pushed. I'd start with single sites and add pairs if playtests show the zone always ends up deep in one side's field.
3. **Should champions be affected?** I've said yes, so players can dive into a zone. If Thelanis makes champions too strong, it should affect only troops.
4. **Faction flavour later:** a Droaam doctrine that "draws on Xoriat" or a Karrnath one that's immune to Mabar would make the zones part of faction identity.
