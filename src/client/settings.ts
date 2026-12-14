// Client-side preferences that aren't audio (audio keeps its own in audio.ts). Saved in localStorage.

export interface CameraSettings {
  /** Scroll when the mouse touches the screen edge. */
  edgePan: boolean;
  /** Pan speed multiplier (arrows and edge). */
  panSpeed: number;
  /** Wheel zoom speed multiplier. */
  zoomSpeed: number;
}

const KEY = 'fa_camera';
const DEFAULTS: CameraSettings = { edgePan: true, panSpeed: 1, zoomSpeed: 1 };
let cached: CameraSettings | null = null;

export function cameraSettings(): CameraSettings {
  if (!cached) {
    try {
      cached = { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<CameraSettings>) };
    } catch {
      cached = { ...DEFAULTS };
    }
  }
  return cached;
}

export function setCameraSetting<K extends keyof CameraSettings>(k: K, v: CameraSettings[K]): void {
  cameraSettings()[k] = v;
  try {
    localStorage.setItem(KEY, JSON.stringify(cached));
  } catch {
    /* private mode: keep it for this session */
  }
}
