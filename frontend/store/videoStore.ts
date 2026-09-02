import { create } from 'zustand';

export interface CropConfig {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  aspectRatio: string;
}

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
  lut: string | null;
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

export interface ExportSettings {
  applySameCropToAll: boolean;
  outputFormat: 'mp4' | 'webm';
  outputResolution?: { width: number; height: number };
  quality: 'high' | 'medium' | 'low';
  keepAudio: boolean;
}

export interface JobProgress {
  videoId: string;
  progress: number;
  status: 'queued' | 'running' | 'done' | 'error';
  outputUrl?: string;
  errorMessage?: string;
}

interface VideoStore {
  // Video list
  videos: VideoItem[];
  setVideos: (videos: VideoItem[]) => void;
  addVideos: (videos: VideoItem[]) => void;
  updateVideo: (id: string, updates: Partial<VideoItem>) => void;
  removeVideo: (id: string) => void;

  // Active video in crop editor
  activeVideoId: string | null;
  setActiveVideoId: (id: string | null) => void;

  // Crop mode
  applySameCropToAll: boolean;
  setApplySameCropToAll: (value: boolean) => void;
  sharedCrop: CropConfig | null;
  setSharedCrop: (crop: CropConfig | null) => void;

  // Set crop for a specific video (or shared)
  setCrop: (videoId: string, crop: CropConfig) => void;
  getCropForVideo: (videoId: string) => CropConfig | null;

  // Color grade (shared or per-video, mirrors crop mode)
  sharedGrade: ColorGrade | null;
  setSharedGrade: (grade: ColorGrade | null) => void;
  setGrade: (videoId: string, grade: ColorGrade) => void;
  getGradeForVideo: (videoId: string) => ColorGrade | null;

  // Export settings
  exportSettings: ExportSettings;
  setExportSettings: (settings: Partial<ExportSettings>) => void;

  // Batch export state
  batchId: string | null;
  setBatchId: (id: string | null) => void;
  jobProgress: Record<string, JobProgress>;
  updateJobProgress: (videoId: string, progress: Partial<JobProgress>) => void;

  // UI state
  modeSelected: boolean;
  setModeSelected: (v: boolean) => void;
}

export const useVideoStore = create<VideoStore>((set, get) => ({
  videos: [],
  setVideos: (videos) => set({ videos }),
  addVideos: (newVideos) =>
    set((state) => ({ videos: [...state.videos, ...newVideos] })),
  updateVideo: (id, updates) =>
    set((state) => ({
      videos: state.videos.map((v) => (v.id === id ? { ...v, ...updates } : v)),
    })),
  removeVideo: (id) =>
    set((state) => ({ videos: state.videos.filter((v) => v.id !== id) })),

  activeVideoId: null,
  setActiveVideoId: (id) => set({ activeVideoId: id }),

  applySameCropToAll: true,
  setApplySameCropToAll: (value) => set({ applySameCropToAll: value }),
  sharedCrop: null,
  setSharedCrop: (crop) => set({ sharedCrop: crop }),

  setCrop: (videoId, crop) => {
    const { applySameCropToAll } = get();
    if (applySameCropToAll) {
      set({ sharedCrop: crop });
      set((state) => ({
        videos: state.videos.map((v) => ({
          ...v,
          crop,
          status: 'cropped_set' as const,
        })),
      }));
    } else {
      set((state) => ({
        videos: state.videos.map((v) =>
          v.id === videoId ? { ...v, crop, status: 'cropped_set' as const } : v
        ),
      }));
    }
  },

  getCropForVideo: (videoId) => {
    const { applySameCropToAll, sharedCrop, videos } = get();
    if (applySameCropToAll) return sharedCrop;
    const video = videos.find((v) => v.id === videoId);
    return video?.crop || null;
  },

  sharedGrade: null,
  setSharedGrade: (grade) => set({ sharedGrade: grade }),
  setGrade: (videoId, grade) => {
    const { applySameCropToAll } = get();
    if (applySameCropToAll) {
      set({ sharedGrade: grade });
      set((state) => ({
        videos: state.videos.map((v) => ({ ...v, grade })),
      }));
    } else {
      set((state) => ({
        videos: state.videos.map((v) =>
          v.id === videoId ? { ...v, grade } : v
        ),
      }));
    }
  },
  getGradeForVideo: (videoId) => {
    const { applySameCropToAll, sharedGrade, videos } = get();
    if (applySameCropToAll) return sharedGrade;
    const video = videos.find((v) => v.id === videoId);
    return video?.grade || null;
  },

  exportSettings: {
    applySameCropToAll: true,
    outputFormat: 'mp4',
    quality: 'high',
    keepAudio: true,
  },
  setExportSettings: (settings) =>
    set((state) => ({ exportSettings: { ...state.exportSettings, ...settings } })),

  batchId: null,
  setBatchId: (id) => set({ batchId: id }),
  jobProgress: {},
  updateJobProgress: (videoId, progress) =>
    set((state) => ({
      jobProgress: {
        ...state.jobProgress,
        [videoId]: { ...state.jobProgress[videoId], ...progress },
      },
    })),

  modeSelected: false,
  setModeSelected: (v) => set({ modeSelected: v }),
}));
