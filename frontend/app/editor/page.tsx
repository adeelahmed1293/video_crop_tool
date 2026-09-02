'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useVideoStore } from '@/store/videoStore';
import {
  displayCropToPercentage,
  percentageCropToDisplay,
  computeAspectHeight,
  computeAspectWidth,
  clampCropBox,
  buildCssFilter,
  API_BASE,
} from '@/lib/cropMath';
import CropOverlay, { CropBox } from '@/components/CropOverlay';
import AspectRatioPicker from '@/components/AspectRatioPicker';
import CropNumericInputs from '@/components/CropNumericInputs';
import Filmstrip from '@/components/Filmstrip';
import ResultPreviewPane from '@/components/ResultPreviewPane';
import VideoSidebarList from '@/components/VideoSidebarList';
import ColorGradePanel from '@/components/ColorGradePanel';
import { defaultColorGrade, ColorGrade } from '@/store/videoStore';

export default function EditorPage() {
  const router = useRouter();
  const {
    videos,
    activeVideoId,
    applySameCropToAll,
    setCrop,
    getCropForVideo,
    setGrade,
    getGradeForVideo,
    setApplySameCropToAll,
    setActiveVideoId,
  } = useVideoStore();

  const videoRef = useRef<HTMLVideoElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);

  const [playerSize, setPlayerSize] = useState({ w: 0, h: 0 });
  const [currentTime, setCurrentTime] = useState(0);
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [customW, setCustomW] = useState(16);
  const [customH, setCustomH] = useState(9);
  const [cropBox, setCropBox] = useState<CropBox>({ x: 0, y: 0, w: 100, h: 100 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const [videoLoaded, setVideoLoaded] = useState(false);

  const activeVideo = videos.find((v) => v.id === activeVideoId);

  // Redirect if no videos
  useEffect(() => {
    if (videos.length === 0) {
      router.push('/');
    }
  }, [videos, router]);

  // Update player size on resize
  useEffect(() => {
    const updateSize = () => {
      if (playerContainerRef.current) {
        const rect = playerContainerRef.current.getBoundingClientRect();
        setPlayerSize({ w: rect.width, h: rect.height });
      }
    };
    const observer = new ResizeObserver(updateSize);
    if (playerContainerRef.current) observer.observe(playerContainerRef.current);
    updateSize();
    return () => observer.disconnect();
  }, []);

  // Load existing crop when switching videos
  useEffect(() => {
    if (!activeVideo || playerSize.w === 0) return;

    const existingCrop = getCropForVideo(activeVideo.id);
    if (existingCrop) {
      setAspectRatio(existingCrop.aspectRatio);
      const display = percentageCropToDisplay(existingCrop, playerSize.w, playerSize.h);
      setCropBox({ x: display.x, y: display.y, w: display.w, h: display.h });
    } else {
      // Default: full width, locked to selected aspect ratio
      applyDefaultCrop(playerSize.w, playerSize.h, aspectRatio);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVideoId, playerSize.w]);

  const applyDefaultCrop = useCallback(
    (pw: number, ph: number, ar: string) => {
      if (ar === 'custom') {
        const w = pw * 0.8;
        const h = ph * 0.8;
        const x = (pw - w) / 2;
        const y = (ph - h) / 2;
        setCropBox({ x, y, w, h });
      } else {
        // Start from full width
        const w = pw;
        const h = computeAspectHeight(w, ar);
        if (h <= ph) {
          const x = 0;
          const y = (ph - h) / 2;
          setCropBox({ x, y, w, h });
        } else {
          // Height exceeds player — derive from height
          const h2 = ph;
          const w2 = computeAspectWidth(h2, ar);
          const x = (pw - w2) / 2;
          setCropBox({ x, y: 0, w: w2, h: h2 });
        }
      }
    },
    []
  );

  // When aspect ratio changes
  const handleAspectRatioChange = useCallback(
    (newRatio: string) => {
      setAspectRatio(newRatio);
      if (playerSize.w === 0) return;
      if (newRatio === 'custom') return;

      // Recompute crop box from current width
      const newH = computeAspectHeight(cropBox.w, newRatio);
      const clamped = clampCropBox(cropBox.x, cropBox.y, cropBox.w, newH, playerSize.w, playerSize.h);
      setCropBox(clamped);
    },
    [cropBox, playerSize]
  );

  // Persist crop to store
  const persistCrop = useCallback(
    (box: CropBox, ar: string) => {
      if (!activeVideo || playerSize.w === 0) return;
      const pct = displayCropToPercentage(box.x, box.y, box.w, box.h, playerSize.w, playerSize.h);
      setCrop(activeVideo.id, { ...pct, aspectRatio: ar });
    },
    [activeVideo, playerSize, setCrop]
  );

  const handleCropChange = useCallback(
    (newBox: CropBox) => {
      setCropBox(newBox);
      persistCrop(newBox, aspectRatio);
    },
    [aspectRatio, persistCrop]
  );

  const handleCenter = useCallback(() => {
    if (playerSize.w === 0) return;
    const cx = (playerSize.w - cropBox.w) / 2;
    const cy = (playerSize.h - cropBox.h) / 2;
    const newBox = { ...cropBox, x: cx, y: cy };
    setCropBox(newBox);
    persistCrop(newBox, aspectRatio);
  }, [cropBox, aspectRatio, persistCrop, playerSize]);

  const handleReset = useCallback(() => {
    if (playerSize.w === 0) return;
    applyDefaultCrop(playerSize.w, playerSize.h, aspectRatio);
  }, [applyDefaultCrop, aspectRatio, playerSize]);

  const handleSeek = useCallback((time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
  }, []);

  const handleVideoLoaded = useCallback(() => {
    setVideoLoaded(true);
    if (playerContainerRef.current) {
      const rect = playerContainerRef.current.getBoundingClientRect();
      const pw = rect.width;
      const ph = rect.height;
      setPlayerSize({ w: pw, h: ph });

      // Check for existing crop or apply default
      const existingCrop = activeVideo ? getCropForVideo(activeVideo.id) : null;
      if (existingCrop) {
        const display = percentageCropToDisplay(existingCrop, pw, ph);
        setCropBox({ x: display.x, y: display.y, w: display.w, h: display.h });
      } else {
        applyDefaultCrop(pw, ph, aspectRatio);
      }
    }
  }, [activeVideo, getCropForVideo, applyDefaultCrop, aspectRatio]);

  const handleCopyFromPrevious = useCallback(() => {
    if (!activeVideo) return;
    const activeIndex = videos.findIndex(v => v.id === activeVideoId);
    if (activeIndex <= 0) return;
    const prevCrop = videos[activeIndex - 1]?.crop;
    if (!prevCrop) return;
    setCrop(activeVideo.id, prevCrop);
    setAspectRatio(prevCrop.aspectRatio);
    const display = percentageCropToDisplay(prevCrop, playerSize.w, playerSize.h);
    setCropBox({ x: display.x, y: display.y, w: display.w, h: display.h });
  }, [activeVideo, activeVideoId, videos, setCrop, playerSize]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const allCropped = videos.every(v => v.crop !== null);
  const croppedCount = videos.filter(v => v.crop !== null).length;

  const activeGrade = activeVideo ? (getGradeForVideo(activeVideo.id) ?? defaultColorGrade()) : null;
  const cssFilter = buildCssFilter(activeGrade);

  const handleGradeChange = useCallback(
    (g: ColorGrade) => {
      if (!activeVideo) return;
      setGrade(activeVideo.id, g);
    },
    [activeVideo, setGrade]
  );

  if (!activeVideo) return null;

  const effectiveAspectRatio =
    aspectRatio === 'custom'
      ? `${customW}:${customH}`
      : aspectRatio;

  return (
    <div className="h-screen bg-gray-950 text-white flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="shrink-0 border-b border-white/5 bg-gray-900/80 backdrop-blur-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="text-gray-400 hover:text-white transition-colors p-1"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14" />
                </svg>
              </div>
              <span className="font-semibold text-sm">CropFlow</span>
            </div>
            <span className="text-gray-600">/</span>
            <span className="text-sm text-gray-400">Crop Editor</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Mode toggle */}
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <span>Individual</span>
              <button
                onClick={() => setApplySameCropToAll(!applySameCropToAll)}
                className={`relative w-10 h-5 rounded-full transition-colors ${
                  applySameCropToAll ? 'bg-violet-600' : 'bg-gray-700'
                }`}
              >
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  applySameCropToAll ? 'translate-x-5' : 'translate-x-0.5'
                }`} />
              </button>
              <span>Same for all</span>
            </div>

            {/* Progress pill */}
            <div className="flex items-center gap-1.5 bg-white/5 rounded-full px-3 py-1">
              <div className="text-xs text-gray-400">
                {croppedCount}/{videos.length} cropped
              </div>
              {allCropped && (
                <span className="text-xs text-emerald-400">✓</span>
              )}
            </div>

            <button
              onClick={() => router.push('/review')}
              disabled={croppedCount === 0}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-sm font-medium transition-all shadow-lg shadow-violet-500/20"
            >
              Review & Export
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar — individual mode */}
        {!applySameCropToAll && (
          <aside className="w-52 shrink-0 border-r border-white/5 bg-gray-900/50 overflow-hidden flex flex-col">
            <VideoSidebarList onCopyFromPrevious={handleCopyFromPrevious} />
          </aside>
        )}

        {/* Center — Video Player */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Video area */}
          <div className="flex-1 flex items-center justify-center bg-gray-950 relative overflow-hidden p-4">
            <div
              ref={playerContainerRef}
              className="relative bg-black"
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                aspectRatio: activeVideo ? `${activeVideo.width}/${activeVideo.height}` : undefined,
              }}
            >
              <video
                ref={videoRef}
                src={`${API_BASE}${activeVideo.sourceUrl}`}
                className="block w-full h-full"
                style={{ filter: cssFilter }}
                onLoadedMetadata={handleVideoLoaded}
                onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                loop
                crossOrigin="anonymous"
              />

              {/* Crop Overlay */}
              {videoLoaded && playerSize.w > 0 && (
                <CropOverlay
                  playerWidth={playerSize.w}
                  playerHeight={playerSize.h}
                  cropBox={cropBox}
                  aspectRatio={effectiveAspectRatio}
                  onChange={handleCropChange}
                />
              )}

              {/* Play/Pause */}
              <button
                onClick={togglePlay}
                className="absolute bottom-3 left-3 w-8 h-8 bg-black/60 hover:bg-black/80 rounded-full flex items-center justify-center transition-all z-10"
              >
                {isPlaying ? (
                  <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7L8 5z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Filmstrip */}
          <div className="shrink-0 px-4 pb-3 bg-gray-900/30 border-t border-white/5">
            <Filmstrip
              videoId={activeVideo.id}
              thumbnails={activeVideo.thumbnails}
              durationSec={activeVideo.durationSec}
              currentTime={currentTime}
              onSeek={handleSeek}
            />
          </div>
        </div>

        {/* Right Panel — Controls */}
        <aside className="w-64 shrink-0 border-l border-white/5 bg-gray-900/50 flex flex-col overflow-y-auto">
          <div className="p-4 space-y-5">
            {/* Video info */}
            <div>
              <p className="text-xs text-gray-600 truncate">{activeVideo.originalName}</p>
              <p className="text-xs text-gray-600">{activeVideo.width}×{activeVideo.height}</p>
            </div>

            <div className="h-px bg-white/5" />

            {/* Aspect Ratio */}
            <AspectRatioPicker
              value={aspectRatio}
              onChange={handleAspectRatioChange}
              customW={customW}
              customH={customH}
              onCustomChange={(w, h) => {
                setCustomW(w);
                setCustomH(h);
              }}
            />

            <div className="h-px bg-white/5" />

            {/* Numeric Inputs */}
            {videoLoaded && playerSize.w > 0 && (
              <CropNumericInputs
                cropBox={cropBox}
                playerWidth={playerSize.w}
                playerHeight={playerSize.h}
                videoWidth={activeVideo.width}
                videoHeight={activeVideo.height}
                onChange={handleCropChange}
                onCenter={handleCenter}
                onReset={handleReset}
              />
            )}

            <div className="h-px bg-white/5" />

            {/* Live Preview */}
            {showPreview && videoLoaded && playerSize.w > 0 && (
              <ResultPreviewPane
                videoRef={videoRef}
                cropBox={cropBox}
                playerWidth={playerSize.w}
                playerHeight={playerSize.h}
                cssFilter={cssFilter}
              />
            )}

            <div className="h-px bg-white/5" />

            {/* Color & Effects */}
            {activeGrade && (
              <ColorGradePanel
                grade={activeGrade}
                durationSec={activeVideo.durationSec}
                onChange={handleGradeChange}
              />
            )}

            <button
              onClick={() => setShowPreview(!showPreview)}
              className="w-full py-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors border border-white/5 rounded-lg"
            >
              {showPreview ? '▲ Hide preview' : '▼ Show preview'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
