import express from 'express';
import path from 'path';
import fs from 'fs';
import { jobQueue } from '../services/jobQueue';
import { BatchExportRequest, ProgressEvent } from '../types';

const router = express.Router();

const UPLOADS_DIR = path.join(__dirname, '../../uploads');
const OUTPUTS_DIR = path.join(__dirname, '../../outputs');

/**
 * POST /export/batch
 * Starts a batch export job. Returns batchId for SSE subscription.
 */
router.post('/batch', express.json(), async (req, res) => {
  const body = req.body as BatchExportRequest;

  if (!body.videos || body.videos.length === 0) {
    res.status(400).json({ error: 'No videos specified' });
    return;
  }

  // Resolve input paths
  const videoJobs = [];
  for (const v of body.videos) {
    // Find the uploaded file
    const files = fs.readdirSync(UPLOADS_DIR);
    const matchingFile = files.find(f => f.startsWith(v.id));

    if (!matchingFile) {
      res.status(400).json({ error: `Video file not found for id: ${v.id}` });
      return;
    }

    videoJobs.push({
      id: v.id,
      filename: v.filename,
      originalName: v.originalName,
      inputPath: path.join(UPLOADS_DIR, matchingFile),
      crop: v.crop,
      grade: v.grade || null,
      sourceWidth: v.width,
      sourceHeight: v.height,
      durationSec: v.durationSec || 0,
    });
  }

  const batchId = jobQueue.enqueueBatch(videoJobs, body.settings, OUTPUTS_DIR);

  res.json({ batchId });
});

/**
 * GET /export/progress/:batchId
 * Server-Sent Events stream for progress updates
 */
router.get('/progress/:batchId', (req, res) => {
  const { batchId } = req.params;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  const sendEvent = (event: ProgressEvent) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  // Send current status immediately
  const currentJobs = jobQueue.getJobsByBatch(batchId);
  for (const job of currentJobs) {
    sendEvent({
      type: job.status === 'done' ? 'done' : job.status === 'error' ? 'error' : 'progress',
      videoId: job.videoId,
      jobId: job.jobId,
      progress: job.progress,
      outputUrl: job.status === 'done'
        ? `/outputs/${job.videoId}_cropped.${job.settings.outputFormat}`
        : undefined,
      errorMessage: job.errorMessage,
    });
  }

  const progressListener = (eventBatchId: string, event: ProgressEvent) => {
    if (eventBatchId === batchId) {
      sendEvent(event);

      if (event.type === 'batch_done') {
        res.end();
        jobQueue.off('progress', progressListener);
      }
    }
  };

  jobQueue.on('progress', progressListener);

  req.on('close', () => {
    jobQueue.off('progress', progressListener);
  });
});

/**
 * GET /export/status/:batchId
 * Polling fallback — returns current status of all jobs in a batch
 */
router.get('/status/:batchId', (req, res) => {
  const { batchId } = req.params;
  const jobs = jobQueue.getJobsByBatch(batchId);

  res.json({
    jobs: jobs.map(j => ({
      jobId: j.jobId,
      videoId: j.videoId,
      status: j.status,
      progress: j.progress,
      outputUrl: j.status === 'done'
        ? `/outputs/${j.videoId}_cropped.${j.settings.outputFormat}`
        : undefined,
      errorMessage: j.errorMessage,
    })),
  });
});

export default router;
