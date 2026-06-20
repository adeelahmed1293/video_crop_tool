import { CropConfig } from '@/store/videoStore';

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

export { API_BASE };
