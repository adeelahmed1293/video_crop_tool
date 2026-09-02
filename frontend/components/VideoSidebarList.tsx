'use client';

import React from 'react';
import { useVideoStore, VideoItem } from '@/store/videoStore';
import { API_BASE, formatDuration, isGradeActive } from '@/lib/cropMath';

interface VideoSidebarListProps {
  onCopyFromPrevious: () => void;
}

export default function VideoSidebarList({ onCopyFromPrevious }: VideoSidebarListProps) {
  const { videos, activeVideoId, setActiveVideoId } = useVideoStore();

  const activeIndex = videos.findIndex(v => v.id === activeVideoId);
  const canCopy = activeIndex > 0 && videos[activeIndex - 1]?.crop;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
        <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider">Videos</h3>
        <span className="text-xs text-gray-600">{videos.length}</span>
      </div>

      {/* Copy from previous */}
      {canCopy && (
        <div className="px-2 pt-2">
          <button
            onClick={onCopyFromPrevious}
            className="w-full py-1.5 text-xs text-violet-300 bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/20 rounded-lg transition-all"
          >
            ↓ Copy crop from previous
          </button>
        </div>
      )}

      {/* Video list */}
      <div className="flex-1 overflow-y-auto">
        {videos.map((video, index) => (
          <VideoListItem
            key={video.id}
            video={video}
            index={index}
            isActive={video.id === activeVideoId}
            onClick={() => setActiveVideoId(video.id)}
          />
        ))}
      </div>
    </div>
  );
}

function VideoListItem({
  video,
  index,
  isActive,
  onClick,
}: {
  video: VideoItem;
  index: number;
  isActive: boolean;
  onClick: () => void;
}) {
  const statusConfig = {
    uploaded: { color: 'text-gray-500', label: 'Not set', dot: 'bg-gray-600' },
    cropped_set: { color: 'text-emerald-400', label: 'Cropped ✓', dot: 'bg-emerald-400' },
    processing: { color: 'text-amber-400', label: 'Processing…', dot: 'bg-amber-400 animate-pulse' },
    done: { color: 'text-blue-400', label: 'Done ✓', dot: 'bg-blue-400' },
    error: { color: 'text-red-400', label: 'Error', dot: 'bg-red-400' },
  };

  const sc = statusConfig[video.status];

  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-3 py-2.5 border-b border-white/[0.04] transition-all flex items-center gap-2.5 ${
        isActive
          ? 'bg-violet-600/15 border-l-2 border-l-violet-500'
          : 'hover:bg-white/[0.03] border-l-2 border-l-transparent'
      }`}
    >
      {/* Thumbnail */}
      <div className="w-10 h-7 rounded overflow-hidden bg-gray-800 shrink-0">
        {video.thumbnails[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`${API_BASE}${video.thumbnails[0]}`}
            alt={video.originalName}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gray-700" />
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-xs text-white truncate">{video.originalName}</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
          <span className={`text-[10px] ${sc.color}`}>{sc.label}</span>
          {isGradeActive(video.grade) && (
            <span className="text-[10px] text-fuchsia-400">· FX</span>
          )}
        </div>
      </div>

      {/* Index */}
      <span className="text-[10px] text-gray-600 shrink-0">#{index + 1}</span>
    </button>
  );
}
