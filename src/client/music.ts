// In-match music. Lengths are fixed here (seconds, from ffprobe of assets/audio/music) so every client can work out
// which track and which second should be playing from the match clock alone, before any file has loaded.

export const BATTLE_TRACKS: Record<string, number> = {
  last_noble_theme: 223.373,
  tft_frozen_throne: 80.17,
  tft_night_elves_song: 293.773,
  tft_illidan_stormrage: 108.016,
  tft_lady_vashj: 87.197,
  tft_pursuit_of_illidan: 82.547,
  tft_vengeance_blood_elves: 144.562,
  tft_king_arthas: 122.305,
  tft_last_days_alliance: 284.656,
  tft_power_of_the_horde: 281.6,
  tft_orcish_hordes: 112.509,
  tft_remnants_of_the_horde: 324.963,
  tft_lich_king: 79.203,
  tft_last_days_scourge: 270.681,
};

/** The match's playlist: every battle track, shuffled by the match seed, so both players get the same order. */
export function battlePlaylist(seed: number): string[] {
  const keys = Object.keys(BATTLE_TRACKS);
  let s = seed >>> 0 || 1;
  const rand = () => {
    // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = keys.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }
  return keys;
}
