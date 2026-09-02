import { CropConfig, ColorGrade, GradePreset } from '@/store/videoStore';

const API_BASE = 'http://localhost:3001';

/**
 * Scale factor between CSS display pixels and source video pixels.
 * The crop overlay operates in display pixels; we must convert to source pixels.
 */
export function computeScaleFactor(
  videoElement: HTMLVideoElement,
  displayWidth: number,
  displayHeight: number
): { scaleX: number; scaleY: number } {
  return {
    scaleX: videoElement.videoWidth / displayWidth,
    scaleY: videoElement.videoHeight / displayHeight,
  };
}

/**
 * Convert display-space crop box (CSS pixels) to percentage-based CropConfig.
 * This is what we store — resolution-agnostic.
 *
 * @param displayX   - left edge of crop box in CSS px
 * @param displayY   - top edge of crop box in CSS px
 * @param displayW   - width of crop box in CSS px
 * @param displayH   - height of crop box in CSS px
 * @param playerW    - rendered width of the video player element in CSS px
 * @param playerH    - rendered height of the video player element in CSS px
 */
export function displayCropToPercentage(
  displayX: number,
  displayY: number,
  displayW: number,
  displayH: number,
  playerW: number,
  playerH: number
): Pick<CropConfig, 'xPct' | 'yPct' | 'wPct' | 'hPct'> {
  // Clamp to [0, 1]
  const clamp = (v: number) => Math.max(0, Math.min(1, v));

  const xPct = clamp(displayX / playerW);
  const yPct = clamp(displayY / playerH);
  const wPct = clamp(displayW / playerW);
  const hPct = clamp(displayH / playerH);

  return { xPct, yPct, wPct, hPct };
}

/**
 * Convert percentage-based CropConfig back to display-space coordinates.
 * Used to render the crop overlay at the correct position.
 */
export function percentageCropToDisplay(
  crop: Pick<CropConfig, 'xPct' | 'yPct' | 'wPct' | 'hPct'>,
  playerW: number,
  playerH: number
): { x: number; y: number; w: number; h: number } {
  return {
    x: crop.xPct * playerW,
    y: crop.yPct * playerH,
    w: crop.wPct * playerW,
    h: crop.hPct * playerH,
  };
}

/**
 * Snap a value to nearest even integer (FFmpeg requirement for most codecs).
 */
export function snapToEven(val: number): number {
  return Math.max(2, Math.round(val / 2) * 2);
}

/**
 * Given an aspect ratio string (e.g. "16:9"), compute the locked height
 * from a given width (or width from height).
 */
export function computeAspectHeight(width: number, aspectRatio: string): number {
  const parts = aspectRatio.split(':');
  if (parts.length !== 2) return width;
  const [w, h] = parts.map(Number);
  return (width * h) / w;
}

export function computeAspectWidth(height: number, aspectRatio: string): number {
  const parts = aspectRatio.split(':');
  if (parts.length !== 2) return height;
  const [w, h] = parts.map(Number);
  return (height * w) / h;
}

/**
 * Clamp crop box to stay within player bounds
 */
export function clampCropBox(
  x: number,
  y: number,
  w: number,
  h: number,
  playerW: number,
  playerH: number
): { x: number; y: number; w: number; h: number } {
  const clampedW = Math.min(w, playerW);
  const clampedH = Math.min(h, playerH);
  const clampedX = Math.max(0, Math.min(x, playerW - clampedW));
  const clampedY = Math.max(0, Math.min(y, playerH - clampedH));
  return { x: clampedX, y: clampedY, w: clampedW, h: clampedH };
}

/**
 * Format duration in seconds to MM:SS
 */
export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Format file size in bytes to human-readable string
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const ASPECT_RATIOS = [
  { label: '9:16', value: '9:16', description: 'Reels / Shorts / TikTok' },
  { label: '16:9', value: '16:9', description: 'YouTube / Landscape' },
  { label: '1:1', value: '1:1', description: 'Square' },
  { label: '4:5', value: '4:5', description: 'Instagram Feed' },
  { label: '4:3', value: '4:3', description: 'Classic' },
  { label: '3:4', value: '3:4', description: 'Portrait' },
  { label: '21:9', value: '21:9', description: 'Cinematic' },
  { label: 'Custom', value: 'custom', description: 'Free-form' },
];

export const GRADE_PRESETS: { value: GradePreset; label: string; description: string }[] = [
  { value: 'none', label: 'None', description: 'No preset' },
  { value: 'bw', label: 'B&W', description: 'Black & white' },
  { value: 'sepia', label: 'Sepia', description: 'Warm brown tone' },
  { value: 'vintage', label: 'Vintage', description: 'Faded film look' },
  { value: 'cinematic', label: 'Cinematic', description: 'Teal & orange' },
  { value: 'vhs', label: 'VHS', description: 'Retro tape look' },
  { value: 'glow', label: 'Glow', description: 'Soft bloom' },
  { value: 'dreamy', label: 'Dreamy', description: 'Soft & bright' },
  { value: 'lightleak', label: 'Light Leak', description: 'Warm wash' },
];

export const LUT_NAMES = [
  { value: 'filmic', label: 'Filmic' },
  { value: 'teal_orange', label: 'Teal & Orange' },
  { value: 'vintage_fade', label: 'Vintage Fade' },
  { value: 'moody', label: 'Moody' },
  { value: 'vibrant', label: 'Vibrant' },
];

/**
 * Convert a ColorGrade into a CSS filter string for a live, in-browser
 * approximation of the final ffmpeg output. Grain/vignette/LUT are only
 * approximated — the exported video uses the real ffmpeg filters.
 */
export function buildCssFilter(grade: ColorGrade | null | undefined): string {
  if (!grade || !grade.enabled) return 'none';

  const f: string[] = [];

  // Exposure & brightness (multiplicative)
  const exposure = Math.pow(2, (grade.exposure / 100) * 1.2);
  const brightness = 1 + (grade.brightness / 100) * 0.5;
  f.push(`brightness(${(exposure * brightness).toFixed(3)})`);

  f.push(`contrast(${(1 + (grade.contrast / 100) * 0.6).toFixed(3)})`);
  f.push(`saturate(${(1 + (grade.saturation / 100) * 1.5).toFixed(3)})`);

  // Temperature — approximate warm/cool via sepia + hue rotation
  if (grade.temperature !== 0) {
    const warm = grade.temperature > 0;
    const mag = Math.min(1, Math.abs(grade.temperature) / 100);
    f.push(`sepia(${((warm ? 0.45 : 0.15) * mag).toFixed(3)})`);
    f.push(`hue-rotate(${(warm ? -1 : 1) * mag * 8}deg)`);
  }

  if (grade.blur > 0) {
    f.push(`blur(${((grade.blur / 100) * 4).toFixed(2)}px)`);
  }

  switch (grade.preset) {
    case 'bw':
      f.push('grayscale(1)');
      break;
    case 'sepia':
      f.push('sepia(0.85)');
      break;
    case 'vintage':
      f.push('sepia(0.35) contrast(0.9) saturate(0.8)');
      break;
    case 'cinematic':
      f.push('contrast(1.12) saturate(1.05)');
      break;
    case 'vhs':
      f.push('contrast(1.08) saturate(1.35) hue-rotate(4deg)');
      break;
    case 'glow':
      f.push('brightness(1.06) saturate(1.08)');
      break;
    case 'dreamy':
      f.push('brightness(1.05) saturate(1.12) blur(0.3px)');
      break;
    case 'lightleak':
      f.push('sepia(0.35) brightness(1.06) saturate(1.15) contrast(0.94)');
      break;
  }

  // LUT — rough approximation only
  if (grade.lut) {
    const lutMap: Record<string, string> = {
      filmic: 'contrast(1.04) saturate(1.05) sepia(0.06)',
      teal_orange: 'contrast(1.06) saturate(1.12) hue-rotate(-4deg)',
      vintage_fade: 'contrast(0.9) saturate(0.78) sepia(0.22)',
      moody: 'contrast(1.1) saturate(0.92) brightness(0.96)',
      vibrant: 'saturate(1.35) contrast(1.03)',
    };
    const approx = lutMap[grade.lut];
    if (approx) {
      // Cross-fade between the approximation and neutral by intensity
      const t = grade.lutIntensity / 100;
      const steps = approx.split(' ');
      f.push(...steps.map((s) => blendFilterToken(s, t)));
    }
  }

  return f.join(' ');
}

/**
 * Blend a CSS filter token (e.g. "saturate(1.35)") toward neutral by factor t.
 */
function blendFilterToken(token: string, t: number): string {
  const m = token.match(/^(\w+)\(([\d.-]+)(\w*)\)$/);
  if (!m) return token;
  const [, fn, valStr, unit] = m;
  const v = parseFloat(valStr);
  if (fn === 'grayscale' || fn === 'sepia' || fn === 'blur' || fn === 'brightness') {
    // neutral = 0 for grayscale/sepia/blur, 1 for brightness
    const neutral = fn === 'brightness' ? 1 : 0;
    const out = neutral + (v - neutral) * t;
    return `${fn}(${out.toFixed(3)}${unit})`;
  }
  if (fn === 'contrast' || fn === 'saturate' || fn === 'hue-rotate') {
    const neutral = 1;
    const out = neutral + (v - neutral) * t;
    return `${fn}(${out.toFixed(3)}${unit})`;
  }
  return token;
}

export function isGradeActive(grade: ColorGrade | null | undefined): boolean {
  if (!grade || !grade.enabled) return false;
  return (
    grade.brightness !== 0 ||
    grade.contrast !== 0 ||
    grade.saturation !== 0 ||
    grade.exposure !== 0 ||
    grade.temperature !== 0 ||
    grade.sharpness !== 0 ||
    grade.vignette !== 0 ||
    grade.blur !== 0 ||
    grade.grain !== 0 ||
    grade.fadeInSec !== 0 ||
    grade.fadeOutSec !== 0 ||
    grade.preset !== 'none' ||
    grade.lut !== null
  );
}

export { API_BASE };
