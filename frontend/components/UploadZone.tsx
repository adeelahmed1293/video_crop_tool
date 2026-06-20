'use client';

import React, { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useVideoStore, VideoItem } from '@/store/videoStore';
import { formatDuration, formatFileSize, API_BASE } from '@/lib/cropMath';

const ACCEPTED_TYPES = ['.mp4', '.mov', '.webm', '.mkv'];
const MAX_FILES = 100;

interface UploadingFile {
  name: string;
  size: number;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

export default function UploadZone() {
  const router = useRouter();
  const { addVideos, videos, removeVideo, setModeSelected, setApplySameCropToAll, setActiveVideoId } = useVideoStore();
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState<UploadingFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [showModeModal, setShowModeModal] = useState(false);

  const processFiles = useCallback(async (files: File[]) => {
    const validFiles = files.filter(f => {
      const ext = '.' + f.name.split('.').pop()?.toLowerCase();
      return ACCEPTED_TYPES.includes(ext);
    });

    if (validFiles.length === 0) return;
    if (validFiles.length > MAX_FILES) {
      alert(`Maximum ${MAX_FILES} files allowed`);
      return;
    }

    setIsUploading(true);
    const uploadingState: UploadingFile[] = validFiles.map(f => ({
      name: f.name,
      size: f.size,
      progress: 0,
      status: 'uploading',
    }));
    setUploading(uploadingState);

    try {
      const formData = new FormData();
      validFiles.forEach(f => formData.append('videos', f));

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/upload`);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 100);
          setUploading(prev => prev.map(f => ({ ...f, progress: pct })));
        }
      };

      const result = await new Promise<{ videos: VideoItem[]; errors: any[] }>((resolve, reject) => {
        xhr.onload = () => {
          if (xhr.status === 200) {
            resolve(JSON.parse(xhr.responseText));
          } else {
            reject(new Error('Upload failed'));
          }
        };
        xhr.onerror = () => reject(new Error('Network error'));
        xhr.send(formData);
      });

      setUploading(prev => prev.map(f => ({ ...f, progress: 100, status: 'done' })));
      addVideos(result.videos);

      if (result.errors.length > 0) {
        console.warn('Some files failed:', result.errors);
      }
    } catch (err) {
      setUploading(prev => prev.map(f => ({ ...f, status: 'error', error: 'Upload failed' })));
    } finally {
      setIsUploading(false);
    }
  }, [addVideos]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    processFiles(files);
  }, [processFiles]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    processFiles(files);
    e.target.value = '';
  }, [processFiles]);

  const handleProceed = () => {
    if (videos.length === 0) return;
    if (videos.length > 1) {
      setShowModeModal(true);
    } else {
      setModeSelected(true);
      setApplySameCropToAll(true);
      setActiveVideoId(videos[0].id);
      router.push('/editor');
    }
  };

  const handleModeSelect = (sameForAll: boolean) => {
    setApplySameCropToAll(sameForAll);
    setModeSelected(true);
    setActiveVideoId(videos[0].id);
    setShowModeModal(false);
    router.push('/editor');
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="border-b border-white/5 bg-gray-900/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h1 className="font-semibold text-white">CropFlow</h1>
            <p className="text-xs text-gray-400">Bulk Video Cropping</p>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        {/* Hero */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/20 rounded-full px-4 py-1.5 text-sm text-violet-300 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
            Upload up to 100 videos at once
          </div>
          <h2 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-white via-violet-200 to-fuchsia-300 bg-clip-text text-transparent mb-4">
            Crop videos at scale
          </h2>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            Upload your videos, visually set the crop region, choose an aspect ratio, and export everything in one batch.
          </p>
        </div>

        {/* Drop Zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 ${
            isDragging
              ? 'border-violet-400 bg-violet-500/10 scale-[1.01]'
              : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex flex-col items-center gap-4">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
              isDragging ? 'bg-violet-500/30 scale-110' : 'bg-white/5'
            }`}>
              <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <div>
              <p className="text-lg font-medium text-white mb-1">
                {isDragging ? 'Drop your videos here' : 'Drag & drop videos here'}
              </p>
              <p className="text-sm text-gray-500">MP4, MOV, WebM, MKV · Up to 100 files · Max 2 GB each</p>
            </div>
            <label className="cursor-pointer">
              <input
                type="file"
                multiple
                accept=".mp4,.mov,.webm,.mkv,video/*"
                className="hidden"
                onChange={handleFileInput}
                disabled={isUploading}
              />
              <span className="inline-flex items-center gap-2 px-6 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl font-medium text-sm transition-colors">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Browse Files
              </span>
            </label>
          </div>
        </div>

        {/* Upload Progress */}
        {uploading.length > 0 && (
          <div className="mt-6 space-y-2">
            <p className="text-sm font-medium text-gray-400 mb-3">Uploading {uploading.length} file{uploading.length !== 1 ? 's' : ''}…</p>
            {uploading.slice(0, 5).map((f, i) => (
              <div key={i} className="flex items-center gap-3 bg-white/5 rounded-xl p-3">
                <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate">{f.name}</p>
                  <div className="mt-1 h-1 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-violet-500 rounded-full transition-all duration-300"
                      style={{ width: `${f.progress}%` }}
                    />
                  </div>
                </div>
                <span className="text-xs text-gray-500 shrink-0">{f.progress}%</span>
              </div>
            ))}
            {uploading.length > 5 && (
              <p className="text-xs text-gray-500 pl-3">+{uploading.length - 5} more files…</p>
            )}
          </div>
        )}

        {/* Uploaded Videos Grid */}
        {videos.length > 0 && (
          <div className="mt-10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-gray-400">
                {videos.length} video{videos.length !== 1 ? 's' : ''} ready
              </h3>
              <button
                onClick={handleProceed}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded-xl font-medium text-sm transition-all shadow-lg shadow-violet-500/20 hover:shadow-violet-500/40"
              >
                Continue to Crop Editor
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {videos.map((video) => (
                <div key={video.id} className="group relative bg-white/[0.03] border border-white/5 rounded-xl overflow-hidden hover:border-white/15 transition-all">
                  {/* Thumbnail */}
                  <div className="aspect-video bg-gray-800 relative overflow-hidden">
                    {video.thumbnails[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`${API_BASE}${video.thumbnails[0]}`}
                        alt={video.originalName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <svg className="w-8 h-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14" />
                        </svg>
                      </div>
                    )}
                    {/* Duration badge */}
                    <div className="absolute bottom-1.5 right-1.5 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded font-mono">
                      {formatDuration(video.durationSec)}
                    </div>
                    {/* Status badge */}
                    {video.status === 'cropped_set' && (
                      <div className="absolute top-1.5 left-1.5 bg-emerald-500/90 text-white text-xs px-1.5 py-0.5 rounded-full font-medium">
                        ✓ Cropped
                      </div>
                    )}
                    {/* Remove button */}
                    <button
                      onClick={() => removeVideo(video.id)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 bg-black/60 hover:bg-red-500/80 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  {/* Info */}
                  <div className="p-2.5">
                    <p className="text-xs text-white font-medium truncate">{video.originalName}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {video.width}×{video.height} · {formatFileSize(video.fileSizeBytes)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Mode Select Modal */}
      {showModeModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-white/10 rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-lg font-semibold text-white mb-2">How do you want to crop?</h3>
            <p className="text-sm text-gray-400 mb-6">
              You've uploaded {videos.length} videos. Choose how to apply cropping.
            </p>
            <div className="space-y-3">
              <button
                onClick={() => handleModeSelect(true)}
                className="w-full text-left p-4 bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/30 hover:border-violet-500/60 rounded-xl transition-all group"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-violet-500/30 flex items-center justify-center shrink-0 mt-0.5">
                    <svg className="w-4 h-4 text-violet-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-white group-hover:text-violet-200">Same crop for all videos</p>
                    <p className="text-xs text-gray-500 mt-0.5">Set the crop once and apply it to every video. The crop region is stored as a percentage, so it adapts to different resolutions.</p>
                  </div>
                </div>
              </button>
              <button
                onClick={() => handleModeSelect(false)}
                className="w-full text-left p-4 bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 hover:border-white/15 rounded-xl transition-all group"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-white">Individual crop per video</p>
                    <p className="text-xs text-gray-500 mt-0.5">Set a unique crop for each video one at a time. Use the sidebar to switch between videos.</p>
                  </div>
                </div>
              </button>
            </div>
            <button
              onClick={() => setShowModeModal(false)}
              className="mt-4 w-full py-2 text-sm text-gray-500 hover:text-gray-300 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
