'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useVideoStore } from '@/store/videoStore';
import { API_BASE } from '@/lib/cropMath';

interface JobStatus {
  videoId: string;
  progress: number;
  status: 'queued' | 'running' | 'done' | 'error';
  outputUrl?: string;
  errorMessage?: string;
}

export default function ProgressPage() {
  const router = useRouter();
  const { videos, batchId, exportSettings, updateJobProgress, jobProgress } = useVideoStore();
  const [batchDone, setBatchDone] = useState(false);
  const [zipUrl, setZipUrl] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState(false);
  const esRef = useRef<EventSource | null>(null);

  const videosWithCrop = videos.filter(v => v.crop !== null);

  useEffect(() => {
    if (!batchId) {
      router.push('/');
      return;
    }

    // Connect to SSE
    const es = new EventSource(`${API_BASE}/export/progress/${batchId}`);
    esRef.current = es;

    es.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === 'batch_done') {
        setBatchDone(true);
        setZipUrl(data.zipUrl ? `${API_BASE}${data.zipUrl}` : null);
        es.close();
        return;
      }

      if (data.videoId) {
        updateJobProgress(data.videoId, {
          videoId: data.videoId,
          progress: data.progress || 0,
          status: data.type === 'done' ? 'done' : data.type === 'error' ? 'error' : 'running',
          outputUrl: data.outputUrl ? `${API_BASE}${data.outputUrl}` : undefined,
          errorMessage: data.errorMessage,
        });
      }
    };

    es.onerror = () => {
      // Fallback to polling
      es.close();
      setConnectionError(true);
      startPolling();
    };

    return () => {
      es.close();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId]);

  const startPolling = () => {
    if (!batchId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/export/status/${batchId}`);
        const { jobs } = await res.json();

        for (const job of jobs) {
          updateJobProgress(job.videoId, {
            videoId: job.videoId,
            progress: job.progress,
            status: job.status,
            outputUrl: job.outputUrl ? `${API_BASE}${job.outputUrl}` : undefined,
            errorMessage: job.errorMessage,
          });
        }

        const allDone = jobs.every((j: any) => j.status === 'done' || j.status === 'error');
        if (allDone) {
          setBatchDone(true);
          setZipUrl(`${API_BASE}/download/zip/${batchId}`);
          clearInterval(interval);
        }
      } catch {}
    }, 1500);
  };

  const overallProgress = videosWithCrop.length > 0
    ? videosWithCrop.reduce((sum, v) => sum + (jobProgress[v.id]?.progress || 0), 0) / videosWithCrop.length
    : 0;

  const doneCount = videosWithCrop.filter(v => jobProgress[v.id]?.status === 'done').length;
  const errorCount = videosWithCrop.filter(v => jobProgress[v.id]?.status === 'error').length;

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="border-b border-white/5 bg-gray-900/80 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-3">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 10l4.553-2.069" />
            </svg>
          </div>
          <span className="font-semibold text-sm">CropFlow</span>
          <span className="text-gray-600">/</span>
          <span className="text-sm text-gray-400">{batchDone ? 'Export Complete' : 'Processing…'}</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        {/* Overall Progress */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xl font-semibold">
              {batchDone ? '🎉 All done!' : `Processing ${videosWithCrop.length} video${videosWithCrop.length !== 1 ? 's' : ''}…`}
            </h2>
            <span className="text-sm text-gray-400">{Math.round(overallProgress)}% overall</span>
          </div>
          <div className="h-3 bg-white/5 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-600 to-fuchsia-600 rounded-full transition-all duration-500"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
          <div className="flex gap-4 mt-2 text-xs text-gray-500">
            <span>{doneCount} done</span>
            {errorCount > 0 && <span className="text-red-400">{errorCount} errors</span>}
            <span>{videosWithCrop.length - doneCount - errorCount} remaining</span>
          </div>
        </div>

        {/* Per-video progress */}
        <div className="space-y-2 mb-8">
          {videosWithCrop.map((video) => {
            const progress = jobProgress[video.id];
            const pct = progress?.progress || 0;
            const status = progress?.status || 'queued';

            return (
              <div key={video.id} className="bg-white/[0.02] border border-white/5 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-white truncate max-w-xs">{video.originalName}</p>
                  <div className="flex items-center gap-2 shrink-0">
                    {status === 'done' && progress?.outputUrl && (
                      <a
                        href={`${API_BASE}/download/file/${video.id}_cropped.${exportSettings.outputFormat}?name=${encodeURIComponent(video.originalName)}`}
                        download={video.originalName}
                        className="text-xs text-violet-400 hover:text-violet-300 transition-colors"
                      >
                        ↓ Download
                      </a>
                    )}
                    <StatusBadge status={status} />
                  </div>
                </div>
                <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      status === 'error'
                        ? 'bg-red-500'
                        : status === 'done'
                        ? 'bg-emerald-500'
                        : 'bg-violet-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {status === 'error' && progress?.errorMessage && (
                  <p className="text-xs text-red-400 mt-1">{progress.errorMessage}</p>
                )}
              </div>
            );
          })}
        </div>

        {/* Download section */}
        {batchDone && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-6 text-center">
            <div className="w-12 h-12 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-white mb-1">Export complete!</h3>
            <p className="text-sm text-gray-400 mb-6">
              {doneCount} video{doneCount !== 1 ? 's' : ''} cropped successfully
              {errorCount > 0 ? `, ${errorCount} failed` : ''}
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              {zipUrl && doneCount > 1 && (
                <a
                  href={zipUrl}
                  download
                  className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded-xl font-semibold transition-all shadow-lg shadow-violet-500/20"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download all as ZIP
                </a>
              )}
              <button
                onClick={() => router.push('/')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-xl font-medium transition-all"
              >
                Start new batch
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config = {
    queued: { label: 'Queued', className: 'text-gray-500 bg-gray-500/10' },
    running: { label: 'Processing…', className: 'text-amber-400 bg-amber-500/10 animate-pulse' },
    done: { label: 'Done ✓', className: 'text-emerald-400 bg-emerald-500/10' },
    error: { label: 'Failed', className: 'text-red-400 bg-red-500/10' },
  };
  const c = config[status as keyof typeof config] || config.queued;
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.className}`}>
      {c.label}
    </span>
  );
}
