import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import path from 'path';
import fs from 'fs';
import { CropConfig, ExportSettings, ColorGrade } from '../types';
import { buildColorFilterChain } from './colorFilters';

// Point fluent-ffmpeg to the bundled static binaries
if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic);
}
if (ffprobeStatic && ffprobeStatic.path) {
  ffmpeg.setFfprobePath(ffprobeStatic.path);
}

const THUMBNAILS_DIR = path.join(__dirname, '../../thumbnails');
const OUTPUTS_DIR = path.join(__dirname, '../../outputs');

// Ensure dirs exist
[THUMBNAILS_DIR, OUTPUTS_DIR].forEach(d => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

/**
 * Get video metadata (duration, width, height) using ffprobe
 */
export function getVideoMetadata(
  inputPath: string
): Promise<{ durationSec: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(inputPath, (err, metadata) => {
      if (err) return reject(err);

      const videoStream = metadata.streams.find(s => s.codec_type === 'video');
      if (!videoStream) return reject(new Error('No video stream found'));

      const durationSec = parseFloat(String(metadata.format.duration || '0'));
      const width = videoStream.width || 0;
      const height = videoStream.height || 0;

      resolve({ durationSec, width, height });
    });
  });
}

/**
 * Extract N evenly-spaced thumbnail frames from a video
 * Saves as JPEG images in thumbnails/<videoId>/frame_XX.jpg
 */
export function extractThumbnails(
  inputPath: string,
  videoId: string,
  count: number = 12
): Promise<string[]> {
  return new Promise(async (resolve, reject) => {
    const outputDir = path.join(THUMBNAILS_DIR, videoId);
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

    let durationSec: number;
    try {
      const meta = await getVideoMetadata(inputPath);
      durationSec = meta.durationSec;
    } catch (e) {
      return reject(e);
    }

    // For very short videos, use fewer frames
    const frameCount = Math.min(count, Math.max(1, Math.floor(durationSec)));
    const interval = durationSec / (frameCount + 1);

    const frameUrls: string[] = [];
    let completed = 0;

    const extractFrame = (index: number, timeOffset: number): Promise<void> => {
      return new Promise((res, rej) => {
        const filename = `frame_${String(index).padStart(2, '0')}.jpg`;
        const outputPath = path.join(outputDir, filename);

        ffmpeg(inputPath)
          .seekInput(timeOffset)
          .frames(1)
          .size('320x?')
          .output(outputPath)
          .on('end', () => {
            frameUrls[index] = `/thumbnails/${videoId}/${filename}`;
            res();
          })
          .on('error', (err) => {
            console.warn(`Frame extraction error at ${timeOffset}s:`, err.message);
            // Don't fail the whole batch for one frame
            frameUrls[index] = '';
            res();
          })
          .run();
      });
    };

    const promises: Promise<void>[] = [];
    for (let i = 0; i < frameCount; i++) {
      const timeOffset = interval * (i + 1);
      promises.push(extractFrame(i, timeOffset));
    }

    Promise.all(promises)
      .then(() => resolve(frameUrls.filter(Boolean)))
      .catch(reject);
  });
}

/**
 * Snap a value to the nearest even integer (required by most FFmpeg codecs)
 */
function snapToEven(val: number): number {
  return Math.max(2, Math.round(val / 2) * 2);
}

/**
 * Convert percentage-based crop config to absolute FFmpeg crop parameters
 * Returns { x, y, w, h } all snapped to even integers
 */
export function cropConfigToPixels(
  crop: CropConfig,
  sourceWidth: number,
  sourceHeight: number
): { x: number; y: number; w: number; h: number } {
  const x = snapToEven(crop.xPct * sourceWidth);
  const y = snapToEven(crop.yPct * sourceHeight);
  const w = snapToEven(crop.wPct * sourceWidth);
  const h = snapToEven(crop.hPct * sourceHeight);

  // Clamp to video bounds
  const clampedW = Math.min(w, sourceWidth - x);
  const clampedH = Math.min(h, sourceHeight - y);

  return {
    x: Math.max(0, x),
    y: Math.max(0, y),
    w: Math.max(2, snapToEven(clampedW)),
    h: Math.max(2, snapToEven(clampedH)),
  };
}

/**
 * Quality preset → CRF value (lower = better quality)
 */
function qualityToCRF(quality: 'high' | 'medium' | 'low'): number {
  const map = { high: 18, medium: 23, low: 28 };
  return map[quality];
}

/**
 * Run FFmpeg crop+scale on a video
 * Returns outputPath on completion; calls onProgress(percent) during encoding
 */
export function cropVideo(
  inputPath: string,
  videoId: string,
  crop: CropConfig,
  sourceWidth: number,
  sourceHeight: number,
  settings: ExportSettings,
  grade: ColorGrade | null,
  durationSec: number,
  onProgress: (percent: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const { x, y, w, h } = cropConfigToPixels(crop, sourceWidth, sourceHeight);

    const ext = settings.outputFormat === 'webm' ? 'webm' : 'mp4';
    const outputFilename = `${videoId}_cropped.${ext}`;
    const outputPath = path.join(OUTPUTS_DIR, outputFilename);

    // Build vf filter chain
    let vfFilter = `crop=${w}:${h}:${x}:${y}`;

    // Append color grading / look filters
    if (grade) {
      const gradeChain = buildColorFilterChain(grade, durationSec);
      if (gradeChain) vfFilter += `,${gradeChain}`;
    }

    // If forced output resolution is specified, add scale filter
    if (settings.outputResolution) {
      const outW = snapToEven(settings.outputResolution.width);
      const outH = snapToEven(settings.outputResolution.height);
      vfFilter += `,scale=${outW}:${outH}`;
    }

    const crf = qualityToCRF(settings.quality);

    let command = ffmpeg(inputPath)
      .videoFilter(vfFilter)
      .on('progress', (info) => {
        const pct = Math.min(99, info.percent || 0);
        onProgress(Math.round(pct));
      })
      .on('end', () => {
        onProgress(100);
        resolve(outputPath);
      })
      .on('error', (err) => {
        reject(new Error(`FFmpeg error: ${err.message}`));
      });

    if (settings.outputFormat === 'mp4') {
      command = command
        .videoCodec('libx264')
        .outputOptions([`-crf ${crf}`, '-preset fast', '-movflags +faststart']);

      if (settings.keepAudio) {
        command = command.audioCodec('aac').audioBitrate('128k');
      } else {
        command = command.noAudio();
      }
    } else {
      // webm
      command = command
        .videoCodec('libvpx-vp9')
        .outputOptions([`-crf ${crf}`, '-b:v 0']);

      if (settings.keepAudio) {
        command = command.audioCodec('libopus');
      } else {
        command = command.noAudio();
      }
    }

    command.save(outputPath);
  });
}
