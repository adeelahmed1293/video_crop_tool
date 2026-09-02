import { EventEmitter } from 'events';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { ExportJob, CropConfig, ExportSettings, ProgressEvent, ColorGrade } from '../types';
import { cropVideo } from './ffmpegService';

const MAX_CONCURRENT = 3;
const BATCHES_DIR = path.join(__dirname, '../../outputs/batches');

class JobQueue extends EventEmitter {
  private queue: ExportJob[] = [];
  private running: Map<string, ExportJob> = new Map();
  private completed: Map<string, ExportJob> = new Map();
  private batchOutputPaths: Map<string, string[]> = new Map(); // batchId -> outputPaths
  private outputToOriginalName: Map<string, string> = new Map(); // outputPath -> originalName (for downloads)

  /**
   * Enqueue a batch of export jobs. Returns a batchId.
   */
  enqueueBatch(
    videos: Array<{
      id: string;
      filename: string;
      originalName: string;
      inputPath: string;
      crop: CropConfig;
      grade: ColorGrade | null;
      sourceWidth: number;
      sourceHeight: number;
      durationSec: number;
    }>,
    settings: ExportSettings,
    outputsDir: string
  ): string {
    const batchId = uuidv4();
    this.batchOutputPaths.set(batchId, []);

    for (const video of videos) {
      const jobId = uuidv4();
      const ext = settings.outputFormat === 'webm' ? 'webm' : 'mp4';
      const outputPath = `${outputsDir}/${video.id}_cropped.${ext}`;
      const downloadedName = video.originalName;

      const normalizedOutputPath = path.normalize(outputPath);
      // Store mapping for download: outputPath -> original name for download
      this.outputToOriginalName.set(normalizedOutputPath, downloadedName);

      const job: ExportJob = {
        jobId,
        videoId: video.id,
        filename: video.filename,
        originalName: video.originalName,
        inputPath: video.inputPath,
        outputPath,
        crop: video.crop,
        grade: video.grade,
        sourceWidth: video.sourceWidth,
        sourceHeight: video.sourceHeight,
        durationSec: video.durationSec,
        settings,
        status: 'queued',
        progress: 0,
      };

      // Store batchId reference on job (extends type with extra field)
      (job as any).batchId = batchId;
      this.queue.push(job);
    }

    this.processQueue();
    return batchId;
  }

  private processQueue() {
    while (this.running.size < MAX_CONCURRENT && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.runJob(job);
    }
  }

  private async runJob(job: ExportJob) {
    job.status = 'running';
    this.running.set(job.jobId, job);

    const batchId = (job as any).batchId as string;

    try {
      const outputPath = await cropVideo(
        job.inputPath,
        job.videoId,
        job.crop,
        job.sourceWidth,
        job.sourceHeight,
        job.settings,
        job.grade,
        job.durationSec,
        (percent) => {
          job.progress = percent;
          const event: ProgressEvent = {
            type: 'progress',
            videoId: job.videoId,
            jobId: job.jobId,
            progress: percent,
          };
          this.emit('progress', batchId, event);
        }
      );

      job.status = 'done';
      job.outputPath = outputPath;
      job.progress = 100;

      const outputUrl = `/outputs/${job.videoId}_cropped.${job.settings.outputFormat}`;
      job.outputPath = outputPath;

      const batchOutputs = this.batchOutputPaths.get(batchId) || [];
      batchOutputs.push(path.normalize(outputPath));
      this.batchOutputPaths.set(batchId, batchOutputs);

      this.emit('progress', batchId, {
        type: 'done',
        videoId: job.videoId,
        jobId: job.jobId,
        progress: 100,
        outputUrl,
      } as ProgressEvent);
    } catch (err: any) {
      job.status = 'error';
      job.errorMessage = err.message;

      this.emit('progress', batchId, {
        type: 'error',
        videoId: job.videoId,
        jobId: job.jobId,
        errorMessage: err.message,
      } as ProgressEvent);
    } finally {
      this.running.delete(job.jobId);
      this.completed.set(job.jobId, job);
      this.processQueue();

      // Check if batch is fully done
      this.checkBatchComplete(batchId);
    }
  }

  private checkBatchComplete(batchId: string) {
    // All jobs for this batch
    const batchJobs = [
      ...this.queue,
      ...Array.from(this.running.values()),
      ...Array.from(this.completed.values()),
    ].filter(j => (j as any).batchId === batchId);

    const pending = batchJobs.filter(j => j.status === 'queued' || j.status === 'running');

    if (pending.length === 0) {
      const outputPaths = this.batchOutputPaths.get(batchId) || [];
      // Persist batch manifest to disk so ZIP works after restart
      this.saveBatchToDisk(batchId);
      this.emit('progress', batchId, {
        type: 'batch_done',
        videoId: '',
        zipUrl: `/download/zip/${batchId}`,
      } as ProgressEvent);
    }
  }

  getBatchOutputPaths(batchId: string): string[] {
    // Try in-memory first
    const paths = this.batchOutputPaths.get(batchId);
    if (paths && paths.length > 0) return paths;

    // Fall back to disk manifest
    return this.loadBatchFromDisk(batchId);
  }

  private loadBatchFromDisk(batchId: string): string[] {
    try {
      if (!fs.existsSync(BATCHES_DIR)) return [];
      const manifestPath = path.join(BATCHES_DIR, `${batchId}.json`);
      if (!fs.existsSync(manifestPath)) return [];
      const data = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      // Restore in-memory maps with normalized paths
      const outputPaths = (data.outputPaths || []).map((p: string) => path.normalize(p));
      this.batchOutputPaths.set(batchId, outputPaths);
      for (const entry of data.entries || []) {
        const normalized = path.normalize(entry.outputPath);
        this.outputToOriginalName.set(normalized, entry.originalName);
      }
      return outputPaths;
    } catch {
      return [];
    }
  }

  private saveBatchToDisk(batchId: string) {
    try {
      if (!fs.existsSync(BATCHES_DIR)) fs.mkdirSync(BATCHES_DIR, { recursive: true });
      const outputPaths = this.batchOutputPaths.get(batchId) || [];
      const entries = outputPaths.map(p => {
        const normalized = path.normalize(p);
        return {
          outputPath: normalized,
          originalName: this.outputToOriginalName.get(normalized) || this.outputToOriginalName.get(p) || path.basename(p),
        };
      });
      const manifestPath = path.join(BATCHES_DIR, `${batchId}.json`);
      fs.writeFileSync(manifestPath, JSON.stringify({ batchId, outputPaths: entries.map(e => e.outputPath), entries }, null, 2));
    } catch (err: any) {
      console.error(`[JobQueue] Failed to persist batch ${batchId}:`, err.message);
    }
  }

  getOriginalName(outputPath: string): string {
    const normalized = path.normalize(outputPath);
    return this.outputToOriginalName.get(normalized)
      || this.outputToOriginalName.get(outputPath)
      || path.basename(outputPath);
  }

  getOriginalNameByBatch(batchId: string): Map<string, string> {
    const outputPaths = this.batchOutputPaths.get(batchId) || [];
    const result = new Map<string, string>();
    for (const p of outputPaths) {
      result.set(p, this.outputToOriginalName.get(p) || path.basename(p));
    }
    return result;
  }

  getJobsByBatch(batchId: string): ExportJob[] {
    return [
      ...this.queue,
      ...Array.from(this.running.values()),
      ...Array.from(this.completed.values()),
    ].filter(j => (j as any).batchId === batchId);
  }
}

// Singleton instance
export const jobQueue = new JobQueue();
