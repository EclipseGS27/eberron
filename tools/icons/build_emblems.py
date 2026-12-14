"""Build the emblem icons (abilities, talents, doctrines, passives, blessings, armory, keystone powers).

Each emblem is a game-icons.net glyph (CC BY 3.0, see assets/icons/emblem/CREDITS.md) on a dark field whose colour
says what the thing does: red damage, blue defence, green healing, violet arcane, gold economy, teal constructs,
amber beasts. Writes assets/icons/emblem/<id>.svg.

    npm pack @iconify-json/game-icons && tar xzf iconify-json-game-icons-*.tgz
    python3 tools/icons/build_emblems.py package/icons.json
"""
import json, sys, os

PAL = {
    # field top, field bottom, glow, glyph tint (bottom of the glyph gradient), rim
    'red':    ('#8c2418', '#1c0604', '#ff7a4a', '#ffc9a8', '#d98a5a'),
    'blue':   ('#1f5c8f', '#050f1f', '#7cc8ff', '#cfe9ff', '#8fb8d8'),
    'green':  ('#24774a', '#04170c', '#86ffb2', '#d4ffe2', '#8fd0a4'),
    'violet': ('#5a33a0', '#0f0722', '#c6a2ff', '#e9dcff', '#ad95dc'),
    'gold':   ('#8f6a16', '#1c1203', '#ffd56e', '#fff0c4', '#e3c172'),
    'teal':   ('#167a78', '#031716', '#6ff5e8', '#d0fffa', '#86d4cc'),
    'amber':  ('#8a4c17', '#1d0c02', '#ffb565', '#ffe3c2', '#dca06a'),
    'steel':  ('#4a5563', '#0b0e13', '#b9c6d6', '#eef3f8', '#a9b4c2'),
}

EMBLEMS = {
    # Aaren
    'arcbolt_turret': ('laser-turret', 'teal'),
    'shield_projector': ('energy-shield', 'blue'),
    'repair_drone': ('delivery-drone', 'green'),
    'tapestry_array': ('circuitry', 'violet'),
    'workshop': ('gears', 'teal'),
    'talent_twin_turrets': ('double-shot', 'teal'),
    'talent_pulse_emitter': ('shield-echoes', 'blue'),
    'talent_storm_lattice': ('lightning-branches', 'violet'),
    'talent_drone_swarm': ('bee', 'green'),
    # Ruehnar
    'lores_refrain': ('lyre', 'violet'),
    'inspiring_ballad': ('musical-notes', 'green'),
    'griffon_dive': ('griffin-symbol', 'red'),
    'spear_of_resolve': ('spear-feather', 'gold'),
    'griffon_companion': ('eagle-head', 'amber'),
    'talent_echoing_verse': ('echo-ripples', 'violet'),
    'talent_rallying_ballad': ('trumpet-flag', 'green'),
    'talent_unbroken_resolve': ('heart-shield', 'red'),
    'talent_talon_strike': ('claw-slashes', 'red'),
    # Faction passives and keystone powers
    'harmony_lattice': ('tesla', 'violet'),
    'soul_recycling': ('ghost', 'blue'),
    'pack_momentum': ('paw-print', 'amber'),
    'overclock': ('speedometer', 'red'),
    'sandworm_emergence': ('sand-snake', 'amber'),
    # Karrnath doctrines
    'k_undying': ('raise-skeleton', 'violet'),
    'k_capacitors': ('power-lightning', 'violet'),
    'k_tithe': ('two-coins', 'gold'),
    'k_bulwark': ('templar-shield', 'blue'),
    'k_repairs': ('spanner', 'green'),
    'k_breach': ('drill', 'red'),
    'k_concussive': ('cannon-shot', 'red'),
    'k_stomp': ('stomp', 'red'),
    'k_overclock': ('clockwork', 'red'),
    # Talenta doctrines
    't_pounce': ('velociraptor', 'red'),
    't_spearwall': ('spiked-fence', 'blue'),
    't_caravans': ('old-wagon', 'gold'),
    't_stampede': ('charging-bull', 'red'),
    't_wards': ('totem-mask', 'green'),
    't_hunt': ('wolf-head', 'amber'),
    't_thunder': ('lightning-storm', 'violet'),
    't_apex': ('t-rex-skull', 'red'),
    't_worm': ('earth-worm', 'amber'),
    # Anchor blessings and Armory
    'blessing_fury': ('enrage', 'red'),
    'blessing_warhorn': ('hunting-horn', 'gold'),
    'armory_weapons': ('crossed-swords', 'red'),
    'armory_armor': ('breastplate', 'blue'),
    # Faction crests
    'crest_karrnath': ('wolf-howl', 'steel'),
    'crest_talenta': ('dinosaur-rex', 'amber'),
    # Tiers
    'tier': ('upgrade', 'gold'),
}


def emblem(body: str, pal: str) -> str:
    top, bot, glow, tint, rim = PAL[pal]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
<defs>
<radialGradient id="f" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bot}"/></radialGradient>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="{tint}"/><stop offset="1" stop-color="{glow}"/></linearGradient>
<linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{rim}"/><stop offset="0.5" stop-color="#2a2622"/><stop offset="1" stop-color="{rim}" stop-opacity="0.6"/></linearGradient>
<filter id="d" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="10" result="b"/><feFlood flood-color="{glow}" flood-opacity="0.6"/><feComposite in2="b" operator="in" result="glow"/><feOffset in="SourceAlpha" dy="6" result="o"/><feGaussianBlur in="o" stdDeviation="5" result="ob"/><feFlood flood-color="#000" flood-opacity="0.75"/><feComposite in2="ob" operator="in" result="shadow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="shadow"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect width="128" height="128" fill="{bot}"/>
<rect x="3" y="3" width="122" height="122" rx="3" fill="url(#f)"/>
<g opacity="0.10" stroke="#fff" stroke-width="1" fill="none"><circle cx="64" cy="64" r="54"/><circle cx="64" cy="64" r="44"/></g>
<rect x="3" y="3" width="122" height="122" rx="3" fill="none" stroke="#000" stroke-opacity="0.55" stroke-width="10"/>
<g transform="translate(17 15) scale(0.1836)" filter="url(#d)">{body.replace('fill="currentColor"', 'fill="url(#g)"')}</g>
<rect x="3.5" y="3.5" width="121" height="121" rx="3" fill="none" stroke="url(#r)" stroke-width="2"/>
<path d="M8 5.5 H120" stroke="#fff" stroke-opacity="0.22" stroke-width="1"/>
</svg>
'''


def main():
    src = json.load(open(sys.argv[1]))
    icons = src['icons']
    out = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'icons', 'emblem')
    os.makedirs(out, exist_ok=True)
    used = set()
    for key, (glyph, pal) in EMBLEMS.items():
        body = icons[glyph]['body']
        if 'fill=' not in body:
            body = body.replace('<path ', '<path fill="currentColor" ')
        with open(os.path.join(out, key + '.svg'), 'w') as f:
            f.write(emblem(body, pal))
        used.add(glyph)
    with open(os.path.join(out, 'CREDITS.md'), 'w') as f:
        f.write('# Emblem icons\n\nGlyphs from [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, '
                '[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Composed into emblems by '
                '`tools/icons/build_emblems.py`.\n\nGlyphs used: ' + ', '.join(sorted(used)) + '\n')
    print(len(EMBLEMS), 'emblems')


main()
