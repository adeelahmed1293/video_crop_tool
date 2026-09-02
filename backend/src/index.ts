import express from 'express';
import cors from 'cors';
import path from 'path';
import uploadRouter from './routes/upload';
import exportRouter from './routes/export';
import downloadRouter from './routes/download';
import { ensureLuts } from './services/lutGenerator';

// Ensure bundled LUT files exist for color grading
ensureLuts();

const app = express();
const PORT = process.env.PORT || 3001;

// CORS - allow Next.js frontend
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));

// Serve static files: uploaded videos, thumbnails, outputs
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/thumbnails', express.static(path.join(__dirname, '../thumbnails')));
app.use('/outputs', express.static(path.join(__dirname, '../outputs')));

// API routes
app.use('/upload', uploadRouter);
app.use('/export', exportRouter);
app.use('/download', downloadRouter);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🎬 Video Crop API running at http://localhost:${PORT}`);
});

export default app;
