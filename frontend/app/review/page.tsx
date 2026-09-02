'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useVideoStore, ExportSettings } from '@/store/videoStore';
import { API_BASE, formatDuration, formatFileSize, isGradeActive, GRADE_PRESETS, LUT_NAMES } from '@/lib/cropMath';

export default function ReviewPage() {
  const router = useRouter();
  const {
    videos,
    exportSettings,
    setExportSettings,
    setBatchId,
    updateJobProgress,
    applySameCropToAll,
    sharedCrop,
    getCropForVideo,
    getGradeForVideo,
  } = useVideoStore();

  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videosWithCrop = videos.filter(v => v.crop !== null);

  const handleExport = async () => {
    if (videosWithCrop.length === 0) return;
    setIsExporting(true);
    setError(null);

    try {
      const videosPayload = videosWithCrop.map(v => ({
        id: v.id,
        filename: v.filename,
        originalName: v.originalName,
        width: v.width,
        height: v.height,
        durationSec: v.durationSec,
        crop: getCropForVideo(v.id)!,
        grade: getGradeForVideo(v.id),
      }));

      const res = await fetch(`${API_BASE}/export/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videos: videosPayload,
          settings: {
            ...exportSettings,
            applySameCropToAll,
          },
        }),
      });

      if (!res.ok) throw new Error('Export request failed');
      const { batchId } = await res.json();
      setBatchId(batchId);

      // Initialize progress state
      videosWithCrop.forEach(v => {
        updateJobProgress(v.id, { videoId: v.id, progress: 0, status: 'queued' });
      });

      router.push('/progress');
    } catch (err: any) {
      setError(err.message);
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="border-b border-white/5 bg-gray-900/80 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/editor')} className="text-gray-400 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 10l4.553-2.069" />
                </svg>
              </div>
              <span className="font-semibold text-sm">CropFlow</span>
            </div>
            <span className="text-gray-600">/</span>
            <span className="text-sm text-gray-400">Review & Export</span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="flex gap-8">
          {/* Video List */}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">
                {videosWithCrop.length} video{videosWithCrop.length !== 1 ? 's' : ''} to export
              </h2>
              {videos.length - videosWithCrop.length > 0 && (
                <span className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded-full">
                  {videos.length - videosWithCrop.length} without crop (will be skipped)
                </span>
              )}
            </div>

            <div className="space-y-2">
              {videosWithCrop.map((video) => {
                const crop = getCropForVideo(video.id);
                const grade = getGradeForVideo(video.id);
                const gradeActive = isGradeActive(grade);
                const gradeLabel = gradeActive
                  ? grade?.lut
                    ? `LUT: ${LUT_NAMES.find(l => l.value === grade.lut)?.label || grade.lut}`
                    : GRADE_PRESETS.find(p => p.value === grade?.preset)?.label
                  : null;
                return (
                  <div
                    key={video.id}
                    className="flex items-center gap-4 bg-white/[0.02] border border-white/5 rounded-xl p-3 hover:border-white/10 transition-all"
                  >
                    {/* Thumbnail with crop preview */}
                    <div className="relative w-20 h-12 bg-gray-800 rounded-lg overflow-hidden shrink-0">
                      {video.thumbnails[0] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`${API_BASE}${video.thumbnails[0]}`}
                          alt=""
                          className="w-full h-full object-cover opacity-50"
                        />
                      )}
                      {/* Crop box overlay */}
                      {crop && (
                        <div
                          className="absolute border-2 border-violet-400"
                          style={{
                            left: `${crop.xPct * 100}%`,
                            top: `${crop.yPct * 100}%`,
                            width: `${crop.wPct * 100}%`,
                            height: `${crop.hPct * 100}%`,
                          }}
                        />
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{video.originalName}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {video.width}×{video.height} · {formatDuration(video.durationSec)} · {formatFileSize(video.fileSizeBytes)}
                      </p>
                    </div>

                    {/* Crop info */}
                    {crop && (
                      <div className="text-right shrink-0">
                        <div className="flex items-center gap-1.5 justify-end">
                          <span className="text-xs font-medium text-violet-300 bg-violet-500/10 border border-violet-500/20 px-2 py-1 rounded-full">
                            {crop.aspectRatio}
                          </span>
                          {gradeActive && gradeLabel && (
                            <span className="text-xs font-medium text-fuchsia-300 bg-fuchsia-500/10 border border-fuchsia-500/20 px-2 py-1 rounded-full">
                              {gradeLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-600 mt-1">
                          {Math.round(crop.xPct * video.width)},{Math.round(crop.yPct * video.height)} →{' '}
                          {Math.round(crop.wPct * video.width)}×{Math.round(crop.hPct * video.height)}px
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Export Settings */}
          <div className="w-72 shrink-0">
            <div className="bg-gray-900/50 border border-white/5 rounded-2xl p-5 space-y-5 sticky top-6">
              <h3 className="font-semibold text-white">Export Settings</h3>

              {/* Format */}
              <div>
                <label className="text-xs font-medium text-gray-400 uppercase tracking-wider block mb-2">Format</label>
                <div className="flex gap-2">
                  {(['mp4', 'webm'] as const).map(fmt => (
                    <button
                      key={fmt}
                      onClick={() => setExportSettings({ outputFormat: fmt })}
                      className={`flex-1 py-2 text-sm rounded-xl border transition-all ${
                        exportSettings.outputFormat === fmt
                          ? 'bg-violet-600/20 border-violet-500 text-violet-200'
                          : 'bg-white/[0.03] border-white/10 text-gray-400 hover:border-white/20'
                      }`}
                    >
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quality */}
              <div>
                <label className="text-xs font-medium text-gray-400 uppercase tracking-wider block mb-2">Quality</label>
                <div className="flex gap-2">
                  {(['high', 'medium', 'low'] as const).map(q => (
                    <button
                      key={q}
                      onClick={() => setExportSettings({ quality: q })}
                      className={`flex-1 py-2 text-xs rounded-xl border transition-all capitalize ${
                        exportSettings.quality === q
                          ? 'bg-violet-600/20 border-violet-500 text-violet-200'
                          : 'bg-white/[0.03] border-white/10 text-gray-400 hover:border-white/20'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Audio */}
              <div className="flex items-center justify-between">
                <label className="text-sm text-gray-300">Keep audio</label>
                <button
                  onClick={() => setExportSettings({ keepAudio: !exportSettings.keepAudio })}
                  className={`relative w-10 h-5 rounded-full transition-colors ${
                    exportSettings.keepAudio ? 'bg-violet-600' : 'bg-gray-700'
                  }`}
                >
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                    exportSettings.keepAudio ? 'translate-x-5' : 'translate-x-0.5'
                  }`} />
                </button>
              </div>

              <div className="h-px bg-white/5" />

              {/* Error */}
              {error && (
                <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              {/* Export button */}
              <button
                onClick={handleExport}
                disabled={isExporting || videosWithCrop.length === 0}
                className="w-full py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl font-semibold transition-all shadow-lg shadow-violet-500/20"
              >
                {isExporting ? 'Starting…' : `Export ${videosWithCrop.length} Video${videosWithCrop.length !== 1 ? 's' : ''}`}
              </button>

              <p className="text-xs text-gray-600 text-center">
                Processing up to 3 videos simultaneously
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
