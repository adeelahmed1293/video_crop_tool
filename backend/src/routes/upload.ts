import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { getVideoMetadata, extractThumbnails } from '../services/ffmpegService';
import { VideoItem } from '../types';

const router = express.Router();

const UPLOADS_DIR = path.join(__dirname, '../../uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-matroska',
  'video/mpeg',
  'video/x-msvideo',
  'video/x-ms-wmv',
];

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const id = uuidv4();
    const ext = path.extname(file.originalname);
    cb(null, `${id}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2 GB
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

/**
 * POST /upload
 * Accepts up to 100 video files. Returns VideoItem[] with metadata + thumbnail URLs.
 */
router.post('/', upload.array('videos', 100), async (req, res) => {
  const files = req.files as Express.Multer.File[];

  if (!files || files.length === 0) {
    res.status(400).json({ error: 'No files uploaded' });
    return;
  }

  const results: VideoItem[] = [];
  const errors: Array<{ filename: string; error: string }> = [];

  for (const file of files) {
    const videoId = path.basename(file.filename, path.extname(file.filename));
    const inputPath = file.path;

    try {
      // Get metadata
      const { durationSec, width, height } = await getVideoMetadata(inputPath);

      // Extract thumbnails (async, don't block response — will be available shortly)
      const thumbnails = await extractThumbnails(inputPath, videoId, 12);

      const videoItem: VideoItem = {
        id: videoId,
        filename: file.filename,
        originalName: file.originalname,
        sourceUrl: `/uploads/${file.filename}`,
        durationSec,
        width,
        height,
        thumbnails,
        crop: null,
        grade: null,
        status: 'uploaded',
        fileSizeBytes: file.size,
        mimeType: file.mimetype,
      };

      results.push(videoItem);
    } catch (err: any) {
      errors.push({ filename: file.originalname, error: err.message });
      // Clean up failed upload
      try { fs.unlinkSync(inputPath); } catch {}
    }
  }

  res.json({ videos: results, errors });
});

/**
 * GET /upload/:videoId/thumbnails
 * Returns thumbnail URLs for a specific video (for lazy loading)
 */
router.get('/:videoId/thumbnails', async (req, res) => {
  const { videoId } = req.params;
  const thumbnailDir = path.join(__dirname, '../../thumbnails', videoId);

  if (!fs.existsSync(thumbnailDir)) {
    res.status(404).json({ error: 'Thumbnails not found' });
    return;
  }

  const files = fs.readdirSync(thumbnailDir)
    .filter(f => f.endsWith('.jpg'))
    .sort()
    .map(f => `/thumbnails/${videoId}/${f}`);

  res.json({ thumbnails: files });
});

export default router;
