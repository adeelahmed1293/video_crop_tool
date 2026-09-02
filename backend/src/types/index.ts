export type GradePreset =
  | 'none'
  | 'bw'
  | 'sepia'
  | 'vintage'
  | 'cinematic'
  | 'vhs'
  | 'glow'
  | 'dreamy'
  | 'lightleak';

export interface ColorGrade {
  enabled: boolean;
  brightness: number;   // -100 .. 100
  contrast: number;     // -100 .. 100
  saturation: number;   // -100 .. 100
  exposure: number;     // -100 .. 100 (EV)
  temperature: number;  // -100 .. 100 (negative = cooler, positive = warmer)
  sharpness: number;    // 0 .. 100
  vignette: number;     // 0 .. 100
  blur: number;         // 0 .. 100
  grain: number;        // 0 .. 100
  fadeInSec: number;    // seconds
  fadeOutSec: number;   // seconds
  preset: GradePreset;
  lut: string | null;   // LUT name (mutually exclusive with preset)
  lutIntensity: number; // 0 .. 100
}

export function defaultColorGrade(): ColorGrade {
  return {
    enabled: true,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    exposure: 0,
    temperature: 0,
    sharpness: 0,
    vignette: 0,
    blur: 0,
    grain: 0,
    fadeInSec: 0,
    fadeOutSec: 0,
    preset: 'none',
    lut: null,
    lutIntensity: 50,
  };
}

export interface VideoItem {
  id: string;
  filename: string;
  originalName: string;
  sourceUrl: string;
  durationSec: number;
  width: number;
  height: number;
  thumbnails: string[];
  crop: CropConfig | null;
  grade: ColorGrade | null;
  status: 'uploaded' | 'cropped_set' | 'processing' | 'done' | 'error';
  outputUrl?: string;
  errorMessage?: string;
  fileSizeBytes: number;
  mimeType: string;
}

export interface CropConfig {
  xPct: number;   // 0–1
  yPct: number;   // 0–1
  wPct: number;   // 0–1
  hPct: number;   // 0–1
  aspectRatio: string;  // "9:16" | "16:9" | "1:1" | "4:5" | "4:3" | "3:4" | "21:9" | "custom"
}

export interface ExportSettings {
  applySameCropToAll: boolean;
  sharedCrop?: CropConfig;
  outputFormat: 'mp4' | 'webm';
  outputResolution?: { width: number; height: number };
  quality: 'high' | 'medium' | 'low';
  keepAudio: boolean;
}

export interface ExportJob {
  jobId: string;
  videoId: string;
  filename: string;
  originalName: string;
  inputPath: string;
  outputPath: string;
  crop: CropConfig;
  grade: ColorGrade | null;
  sourceWidth: number;
  sourceHeight: number;
  durationSec: number;
  settings: ExportSettings;
  status: 'queued' | 'running' | 'done' | 'error';
  progress: number;
  errorMessage?: string;
}

export interface BatchExportRequest {
  videos: Array<{
    id: string;
    filename: string;
    originalName: string;
    width: number;
    height: number;
    durationSec: number;
    crop: CropConfig;
    grade?: ColorGrade | null;
  }>;
  settings: ExportSettings;
}

export interface ProgressEvent {
  type: 'progress' | 'done' | 'error' | 'batch_done';
  videoId: string;
  jobId?: string;
  progress?: number;
  outputUrl?: string;
  errorMessage?: string;
  zipUrl?: string;
}
