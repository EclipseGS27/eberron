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

/** Graphics quality. Auto starts on High and drops to Low by itself if the frame rate stays poor. */
export type Quality = 'auto' | 'high' | 'low';
const QKEY = 'fa_quality';

export function qualitySetting(): Quality {
  const q = localStorage.getItem(QKEY);
  return q === 'high' || q === 'low' ? q : 'auto';
}

export function setQualitySetting(q: Quality): void {
  try {
    localStorage.setItem(QKEY, q);
  } catch {
    /* private mode */
  }
}
