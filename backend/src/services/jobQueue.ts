import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { ExportJob, CropConfig, ExportSettings, ProgressEvent } from '../types';
import { cropVideo } from './ffmpegService';

const MAX_CONCURRENT = 3;

class JobQueue extends EventEmitter {
  private queue: ExportJob[] = [];
  private running: Map<string, ExportJob> = new Map();
  private completed: Map<string, ExportJob> = new Map();
  private batchOutputPaths: Map<string, string[]> = new Map(); // batchId -> outputPaths

  /**
   * Enqueue a batch of export jobs. Returns a batchId.
   */
  enqueueBatch(
    videos: Array<{
      id: string;
      filename: string;
      inputPath: string;
      crop: CropConfig;
      sourceWidth: number;
      sourceHeight: number;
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

      const job: ExportJob = {
        jobId,
        videoId: video.id,
        filename: video.filename,
        inputPath: video.inputPath,
        outputPath,
        crop: video.crop,
        sourceWidth: video.sourceWidth,
        sourceHeight: video.sourceHeight,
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
      batchOutputs.push(outputPath);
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
      this.emit('progress', batchId, {
        type: 'batch_done',
        videoId: '',
        zipUrl: `/download/zip/${batchId}`,
      } as ProgressEvent);
      // Store outputs for ZIP creation later
    }
  }

  getBatchOutputPaths(batchId: string): string[] {
    return this.batchOutputPaths.get(batchId) || [];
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
