import express from 'express';
import path from 'path';
import fs from 'fs';
import AdmZip from 'adm-zip';
import { jobQueue } from '../services/jobQueue';

const router = express.Router();

const OUTPUTS_DIR = path.join(__dirname, '../../outputs');

/**
 * GET /download/zip/:batchId
 * Builds a ZIP in memory and sends it as an attachment.
 * Uses adm-zip (synchronous, reliable on all platforms).
 */
router.get('/zip/:batchId', (req, res) => {
  const { batchId } = req.params;
  const outputPaths = jobQueue.getBatchOutputPaths(batchId);

  // Filter to files that actually exist on disk
  const existingPaths = outputPaths.filter(p => {
    try { return fs.existsSync(p); } catch { return false; }
  });

  if (existingPaths.length === 0) {
    res.status(404).json({
      error: 'No completed output files found. The batch may still be processing, or files were deleted.',
    });
    return;
  }

  try {
    const zip = new AdmZip();

    for (const filePath of existingPaths) {
      const originalName = jobQueue.getOriginalName(filePath);
      console.log(`[ZIP] Adding: ${originalName} (${filePath})`);
      zip.addLocalFile(filePath, '', originalName);
    }

    const zipBuffer = zip.toBuffer();
    const zipFilename = `cropped_videos_${batchId.slice(0, 8)}.zip`;

    console.log(`[ZIP] Sending: ${zipFilename} (${zipBuffer.length} bytes, ${existingPaths.length} files)`);

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${zipFilename}"`);
    res.setHeader('Content-Length', zipBuffer.length);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.end(zipBuffer);
  } catch (err: any) {
    console.error('[ZIP] Error creating archive:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: `Failed to create ZIP: ${err.message}` });
    }
  }
});

/**
 * GET /download/file/:filename
 * Download a single output file.
 */
router.get('/file/:filename', (req, res) => {
  // Sanitize: prevent directory traversal
  const filename = path.basename(req.params.filename);
  const filePath = path.join(OUTPUTS_DIR, filename);

  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: `File not found: ${filename}` });
    return;
  }

  // Use original name from query param, fall back to lookup, then disk name
  const queryName = typeof req.query.name === 'string' ? req.query.name : null;
  const downloadName = queryName || jobQueue.getOriginalName(filePath) || filename;

  res.download(filePath, downloadName, (err) => {
    if (err && !res.headersSent) {
      console.error('[Download] File send error:', err.message);
      res.status(500).json({ error: 'Failed to send file' });
    }
  });
});

export default router;
