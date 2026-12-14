"""Build the game's sound effects and music from free (CC0 / CC-BY) packs on OpenGameArt.

    python3 build_audio.py [download_dir] [--only key1,key2]

Downloads each pack once into download_dir (default ./_packs, git-ignored), then trims, normalises and encodes
the chosen files to mono MP3 in assets/audio/sfx/<key>_<n>.mp3 and stereo MP3 in assets/audio/music/.
Every key's variations are played at random by src/client/audio.ts. Credits: assets/audio/CREDITS.md.
With --only, just those sound keys are rebuilt (and only the packs they use are downloaded); every other file stays.
Needs ffmpeg with libmp3lame.
"""
import os, re, subprocess, sys, urllib.parse, urllib.request, zipfile, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'audio')
ARGS = [a for a in sys.argv[1:] if not a.startswith('--only')]
ONLY = next((a.split('=', 1)[1].split(',') for a in sys.argv[1:] if a.startswith('--only=')), None)
DL = os.path.abspath(ARGS[0]) if ARGS else os.path.join(HERE, '_packs')
OGA = 'https://opengameart.org/sites/default/files/'

PACKS = {  # folder: file on OpenGameArt
    'creature': '80-CC0-creature-SFX_0.zip', 'rpg80': '80-CC0-RPG-SFX_0.zip', 'sfx100': '100-CC0-SFX_0.zip',
    'combat150': '150gameeffectsounds.zip', 'kenrpg': 'RPGsounds_Kenney.zip', 'kenui': 'kenney_interfaceSounds.zip',
    'kenjingle': 'jingleSounds_Kenney.zip', 'rpgpack': 'rpg_sound_pack.zip', 'swish': 'swishes.zip',
    'sword': 'sword_-_starninjas_1.zip', 'clash': 'sword_clash_-_starninjas_0.zip', 'apparel': 'weapons-apparel.zip',
    'tiny': 'tinysized.zip', 'goblin': 'goblins_0.zip', 'melee3': 'melee sounds.zip',
}
SINGLE = ['magical_1.ogg', 'magical_2.ogg', 'magical_3.ogg', 'magical_4.ogg', 'magical_5.ogg', 'magical_6.ogg', 'magical_7.ogg',
          'Chunky Explosion.mp3', 'explosion_somewhere_far.mp3', 'theircoming.ogg', 'theircoming3.ogg', '10 fanfares.ogg',
          'battleThemeA.mp3', 'Exploration.mp3', 'DST-GrassLands.mp3', 'Fantasy Armies.ogg', 'call_to_war.wav']

C150 = 'combat150/'
SPELL = C150 + '04_magic_spells/'
BOOM = C150 + '03_explosions_destruction/'
MELEE = C150 + '01_combat_melee/'
RNG = C150 + '02_combat_ranged/'
CR = 'creature/'
R80 = 'rpg80/'
S100 = 'sfx100/'
UI = 'kenui/Audio/'
RP = 'rpgpack/RPG Sound Pack/'
AP = 'apparel/sfx/'


def rng(pattern, ns):
    return [pattern % n for n in ns]


# key: (files, peak dB). Keys are what the client asks for; variations are picked at random.
SFX = {
    # Interface
    'ui_click': (rng(UI + 'click_%03d.ogg', [1, 2, 3]), -6),
    'ui_hover': (rng(UI + 'tick_%03d.ogg', [1, 2]), -14),
    # Single soft ticks: the open/close and maximize/minimize sounds are three-note runs up and down, which grated
    # when they played every few seconds.
    'ui_open': ([UI + 'toggle_001.ogg'], -10),
    'ui_close': ([UI + 'pluck_001.ogg'], -10),
    'ui_error': ([UI + 'error_006.ogg', UI + 'error_004.ogg'], -6),
    'ui_confirm': ([UI + 'confirmation_002.ogg'], -6),
    'ui_select': (rng(UI + 'select_%03d.ogg', [1, 2]), -8),
    'ui_place': ([R80 + 'item_wood_01.ogg', R80 + 'item_wood_02.ogg', R80 + 'wood_02.ogg'], -2),
    'ui_sell': (rng(R80 + 'item_coins_%02d.ogg', [1, 2, 3, 4]), -3),
    'gold': (['kenrpg/OGG/handleCoins.ogg', 'kenrpg/OGG/handleCoins2.ogg'], -4),
    # Construction
    'build_start': ([R80 + 'wood_01.ogg', R80 + 'wood_03.ogg', R80 + 'wood_04.ogg', 'kenrpg/OGG/chop.ogg'], -1),
    'build_done': (['tiny/sfx-cc0/metal-hammer-hit-01.wav', 'tiny/sfx-cc0/metal-hammer-hit-02.wav'], -2),
    'upgrade': ([SPELL + 'Earth Spell Impact 2_s07.wav', SPELL + 'Earth Spell Impact 4_s07.wav'], -3),
    # Melee: swings, blades on armour, blows on flesh
    'swing': (rng('swish/swishes/swish-%d.wav', [1, 2, 3, 4, 6, 7, 9, 11]), -4),
    'clash': (rng('clash/sword_clash.%d.ogg', [1, 2, 3, 4, 5, 6]) + rng(AP + 'sword-knife-clash-%02d.wav', [1, 4, 7, 10]), -3),
    'blade': (rng('sword/sword - StarNinjas/sword.%d.ogg', [1, 2, 3, 4, 5, 6]) + rng(R80 + 'blade_%02d.ogg', [1, 2, 3]), -3),
    'flesh': ([], -3),  # filled below
    'heavy_hit': ([], -1),  # filled below
    'bite': ([RP + 'NPC/beetle/bite-small.wav', RP + 'NPC/beetle/bite-small2.wav', RP + 'NPC/beetle/bite-small3.wav', 'melee3/melee sounds/animal melee sound.wav'], -3),
    # Ranged
    'arcbolt': ([RNG + 'ZapLauncher_01_s01.wav', RNG + 'ZapLauncher_02_s01.wav', RNG + 'ZapLauncher_03_s01.wav', SPELL + 'ElectroZap_s01.wav'], -6),
    'dart': ([AP + 'arrow-feathers-01.wav', AP + 'arrow-feathers-02.wav', AP + 'arrow-feathers-03.wav'], -3),
    'cannon': ([RNG + 'HeavyShot_01_s01.wav', RNG + 'HeavyShot_02_s01.wav', RNG + 'HeavyShot_03_s01.wav'], -2),
    'shell_hit': ([BOOM + 'BlastImpact_01_s01.wav', BOOM + 'BlastImpact_02_s01.wav', BOOM + 'BlastImpact_03_s01.wav'], -2),
    'spirit': (['magical_2.ogg', 'magical_3.ogg', 'magical_5.ogg'], -5),
    'lightning': (rng(SPELL + 'Lightning Spell Impact %d_s06.wav', [1, 2, 3, 4, 5]), -3),
    'arcane_hit': ([SPELL + 'EnergyZap_s01.wav', SPELL + 'PowerZap_01_s01.wav'], -6),
    # Voices
    'roar_big': ([CR + 'roar_01.ogg', CR + 'roar_02.ogg', CR + 'roar_03.ogg', R80 + 'creature_roar_01.ogg', R80 + 'creature_roar_02.ogg', R80 + 'creature_roar_03.ogg'], -1),
    'beast_grunt': (rng(RP + 'NPC/gutteral beast/mnstr%d.wav', [1, 2, 3, 4, 5, 6, 7, 8]), -3),
    'raptor': (rng(CR + 'monster_%02d.ogg', [3, 4]), -4),  # 1, 2 and 5 are shrill screeches
    'raptor_die': ([R80 + 'creature_die_01.ogg'], -3),  # no screams: they played on every raptor death
    'giant': (rng(RP + 'NPC/giant/giant%d.wav', [1, 2, 3, 4, 5]), -2),
    'undead': (rng(RP + 'NPC/shade/shade%d.wav', [1, 3, 5, 7, 9, 11]), -4),
    'grunt': (rng(CR + 'grunt_%02d.ogg', [1, 2, 3, 4, 5]), -4),
    'hurt': (rng(CR + 'hurt_%02d.ogg', [3, 4, 5]), -4),  # 1 and 2 are high-pitched cries
    'troll': (rng(CR + 'troll_%02d.ogg', [1, 2, 3]), -4),
    # Deaths and destruction
    'bones': ([R80 + 'stones_01.ogg', R80 + 'stones_02.ogg', R80 + 'stones_03.ogg', R80 + 'chain_01.ogg', R80 + 'chain_02.ogg'], -3),
    'metal_break': (rng(S100 + 'metal_%02d.ogg', [1, 3, 5, 7, 9, 11]) + [BOOM + 'Break_01_s01.wav', BOOM + 'Break_02_s01.wav'], -3),
    'construct_die': ([], -2),  # filled below
    'explosion': (['Chunky Explosion.mp3', BOOM + 'low_frequency_explosion_001_48kHz_16bit_1s_a63b8c61_s04.wav'], -1),
    'collapse': ([BOOM + 'low_frequency_explosion_000_48kHz_16bit_2s_84586419_s04.wav', 'explosion_somewhere_far.mp3'], -1),
    # Heroes and keystones
    'turret_deploy': (['tiny/sfx-cc0/metal-hammer-hit-01.wav'], -3),
    'shield': ([SPELL + 'Ice Spell Impact 1_s06.wav', SPELL + 'Ice Spell Impact 3_s06.wav'], -4),
    'heal': (rng(SPELL + 'Healing Spell Impact %d_s08.wav', [1, 3, 5, 7]), -4),
    'array': ([SPELL + 'EMP_01_s01.wav', SPELL + 'EMP_02_s01.wav'], -3),
    'refrain': (rng(SPELL + 'Wind Spell Impact %d_s07.wav', [1, 2, 3]), -3),
    'ballad': (['magical_1.ogg', 'magical_4.ogg', 'magical_6.ogg'], -4),
    'dive': (rng(SPELL + 'Wind Spell Impact %d_s07.wav', [4, 5]), -2),
    'spear_form': (['magical_7.ogg', SPELL + 'Fire Spell Impact 2_s06.wav'], -2),
    'overclock': ([SPELL + 'HeavyZap_s01.wav', SPELL + 'EMP_03_s01.wav'], -2),
    'worm': (rng(SPELL + 'Earth Spell Impact %d_s07.wav', [1, 3, 5]), -1),
    'level_up': ([SPELL + 'Healing Spell Impact 10_s08.wav', SPELL + 'Healing Spell Impact 12_s08.wav'], -3),
    # Match events
    'horn': (['theircoming3.ogg'], -2),
    'alarm': ([S100 + 'gong_01.ogg', S100 + 'gong_02.ogg'], -4),
    'bell': ([S100 + 'bell_01.ogg', S100 + 'bell_02.ogg'], -4),
    # A map objective (Manifest Anchor, Manifest Zone) becomes available: a drum fill and crash, unlike any other cue.
    'objective': (['kenjingle/OGG/jingles_HIT/jingles_HIT15.ogg'], -3),
    'jingle_good': (['kenjingle/OGG/jingles_STEEL/jingles_STEEL01.ogg', 'kenjingle/OGG/jingles_STEEL/jingles_STEEL06.ogg'], -4),
    'jingle_bad': (['kenjingle/OGG/jingles_STEEL/jingles_STEEL04.ogg'], -4),
}
# Victory fanfare: the first of the "10 fanfares"; defeat: the long horn call.
CUTS = {'victory': ('10 fanfares.ogg', 0.0, 5.43, -2), 'defeat': ('theircoming.ogg', 0.0, 9.0, -3)}
# Only the menu track comes from OpenGameArt. The battle tracks (assets/audio/music/tft_*.mp3, last_noble_theme.mp3)
# were added by hand and are left alone by this script.
MUSIC = {'menu': 'Exploration.mp3'}


def needed():
    """Pack and single files the selected keys use (everything without --only)."""
    if not ONLY:
        return list(PACKS.values()) + SINGLE
    files = [f for k in ONLY for f in SFX[k][0]]
    return [PACKS[d] for d in PACKS if any(f.startswith(d + '/') for f in files)] + [f for f in SINGLE if f in files]


def fetch():
    os.makedirs(DL, exist_ok=True)
    for name in needed():
        dst = os.path.join(DL, name)
        if not os.path.exists(dst):
            print('download', name)
            with urllib.request.urlopen(OGA + urllib.parse.quote(name)) as r, open(dst + '.part', 'wb') as f:
                shutil.copyfileobj(r, f)
            os.rename(dst + '.part', dst)
    for folder, name in PACKS.items():
        d = os.path.join(DL, folder)
        if not os.path.isdir(d) and os.path.exists(os.path.join(DL, name)):
            zipfile.ZipFile(os.path.join(DL, name)).extractall(d)


def glob_fill():
    def find(sub, rx):
        d = os.path.join(DL, sub)
        return sorted(sub + f for f in os.listdir(d) if re.match(rx, f))
    SFX['flesh'] = (find(MELEE, r'impact_punch_medium_00[0-4]'), -3)
    SFX['heavy_hit'] = (find(MELEE, r'impact_punch_heavy_00[0-4]') + [MELEE + 'Impact_01_s01.wav', MELEE + 'Impact_02_s01.wav'], -2)
    SFX['construct_die'] = ([BOOM + 'ElectricExplosion_s01.wav'] + find(BOOM, r'explosion_crunch_00[0-2]'), -2)


def peak(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.search(r'max_volume: ([-0-9.]+)', out).group(1))


def encode(src, dst, target_peak, mono=True, start=None, end=None, music=False):
    pre = []
    if start is not None:
        pre = ['-ss', str(start), '-to', str(end)]
    if music:
        af = 'loudnorm=I=-18:TP=-1.5:LRA=11'
        args = ['-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '6']
    else:
        trim = 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse'
        tmp = dst + '.wav'
        subprocess.run(['ffmpeg', '-y', '-v', 'error', *pre, '-i', src, '-af', trim, '-ac', '1', '-ar', '44100', tmp], check=True)
        gain = target_peak - peak(tmp)
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp], capture_output=True, text=True).stdout or 1)
        af = f'volume={gain:.2f}dB,afade=t=out:st={max(0, dur - 0.03):.3f}:d=0.03'
        src, pre = tmp, []
        args = ['-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '5']
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *pre, '-i', src, '-af', af, *args, dst], check=True)
    if not music:
        os.remove(src)


def main():
    fetch()
    if ONLY:
        for key in ONLY:
            files, pk = SFX[key]
            for old in os.listdir(os.path.join(OUT, 'sfx')):
                if re.fullmatch(re.escape(key) + r'_\d+\.mp3', old):
                    os.remove(os.path.join(OUT, 'sfx', old))
            for i, f in enumerate(files):
                encode(os.path.join(DL, f), os.path.join(OUT, 'sfx', f'{key}_{i}.mp3'), pk)
        print('rebuilt', ', '.join(ONLY))
        return
    glob_fill()
    shutil.rmtree(os.path.join(OUT, 'sfx'), ignore_errors=True)
    os.makedirs(os.path.join(OUT, 'sfx'))
    os.makedirs(os.path.join(OUT, 'music'), exist_ok=True)
    for key, (files, pk) in SFX.items():
        assert files, key
        for i, f in enumerate(files):
            encode(os.path.join(DL, f), os.path.join(OUT, 'sfx', f'{key}_{i}.mp3'), pk)
    for key, (f, a, b, pk) in CUTS.items():
        encode(os.path.join(DL, f), os.path.join(OUT, 'sfx', f'{key}_0.mp3'), pk, start=a, end=b)
    for key, f in MUSIC.items():
        encode(os.path.join(DL, f), os.path.join(OUT, 'music', key + '.mp3'), 0, mono=False, music=True)
    n = len(os.listdir(os.path.join(OUT, 'sfx')))
    size = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(OUT) for f in fs)
    print(f'{n} sound files, {len(MUSIC)} music tracks, {size / 1e6:.1f} MB')


main()
