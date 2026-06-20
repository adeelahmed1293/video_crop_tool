'use client';

import React, { useEffect, useRef, useCallback } from 'react';
import { API_BASE, formatDuration } from '@/lib/cropMath';

interface FilmstripProps {
  videoId: string;
  thumbnails: string[];
  durationSec: number;
  currentTime: number;
  onSeek: (time: number) => void;
}

export default function Filmstrip({
  videoId,
  thumbnails,
  durationSec,
  currentTime,
  onSeek,
}: FilmstripProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = (e.clientX - rect.left) / rect.width;
      const time = Math.max(0, Math.min(durationSec, pct * durationSec));
      onSeek(time);
    },
    [durationSec, onSeek]
  );

  const currentPct = durationSec > 0 ? (currentTime / durationSec) * 100 : 0;

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-gray-500">Timeline</span>
        <span className="text-xs text-gray-500 font-mono">
          {formatDuration(currentTime)} / {formatDuration(durationSec)}
        </span>
      </div>

      {/* Filmstrip scroll container */}
      <div
        ref={containerRef}
        className="relative h-16 bg-gray-900 rounded-xl overflow-hidden cursor-crosshair border border-white/5 select-none"
        onClick={handleClick}
      >
        {thumbnails.length > 0 ? (
          <div className="flex h-full">
            {thumbnails.map((thumb, i) => (
              <button
                key={i}
                className="flex-1 h-full overflow-hidden relative group"
                onClick={(e) => {
                  e.stopPropagation();
                  const timeOffset = (i / (thumbnails.length - 1 || 1)) * durationSec;
                  onSeek(timeOffset);
                }}
                title={formatDuration((i / (thumbnails.length - 1 || 1)) * durationSec)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`${API_BASE}${thumb}`}
                  alt={`Frame ${i + 1}`}
                  className="w-full h-full object-cover opacity-70 group-hover:opacity-100 transition-opacity"
                  draggable={false}
                />
                <div className="absolute inset-0 group-hover:bg-violet-500/10 transition-colors" />
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="flex gap-1">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="w-12 h-full bg-gray-800 animate-pulse rounded" />
              ))}
            </div>
          </div>
        )}

        {/* Playhead */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.8)] pointer-events-none transition-none"
          style={{ left: `${currentPct}%` }}
        >
          <div className="absolute -top-0 left-1/2 -translate-x-1/2 w-2 h-2 bg-violet-400 rounded-full" />
          <div className="absolute -bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 bg-violet-400 rounded-full" />
        </div>
      </div>
    </div>
  );
}
