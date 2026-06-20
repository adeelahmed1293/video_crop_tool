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
  inputPath: string;
  outputPath: string;
  crop: CropConfig;
  sourceWidth: number;
  sourceHeight: number;
  settings: ExportSettings;
  status: 'queued' | 'running' | 'done' | 'error';
  progress: number;
  errorMessage?: string;
}

export interface BatchExportRequest {
  videos: Array<{
    id: string;
    filename: string;
    width: number;
    height: number;
    crop: CropConfig;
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
