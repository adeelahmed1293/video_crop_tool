'use client';

import React, { useEffect, useRef } from 'react';
import { CropBox } from './CropOverlay';

interface ResultPreviewPaneProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cropBox: CropBox;
  playerWidth: number;
  playerHeight: number;
  cssFilter?: string;
}

export default function ResultPreviewPane({
  videoRef,
  cropBox,
  playerWidth,
  playerHeight,
  cssFilter = 'none',
}: ResultPreviewPaneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Compute actual pixel ratios
    const draw = () => {
      if (video.paused || video.ended) {
        // Draw once even when paused
        drawFrame(ctx, video, canvas, cropBox, playerWidth, playerHeight);
        animRef.current = requestAnimationFrame(draw);
        return;
      }
      drawFrame(ctx, video, canvas, cropBox, playerWidth, playerHeight);
      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animRef.current);
    };
  }, [videoRef, cropBox, playerWidth, playerHeight]);

  // Determine preview aspect ratio from crop
  const previewAspect = cropBox.w > 0 && cropBox.h > 0 ? cropBox.w / cropBox.h : 1;

  const maxPreviewW = 200;
  const maxPreviewH = 180;

  let previewW: number, previewH: number;
  if (previewAspect >= 1) {
    previewW = Math.min(maxPreviewW, maxPreviewH * previewAspect);
    previewH = previewW / previewAspect;
  } else {
    previewH = Math.min(maxPreviewH, maxPreviewW / previewAspect);
    previewW = previewH * previewAspect;
  }

  return (
    <div>
      <p className="text-xs font-medium text-gray-400 mb-2 uppercase tracking-wider">
        Live Preview
      </p>
      <div
        className="relative mx-auto bg-gray-900 rounded-xl overflow-hidden border border-white/10"
        style={{ width: previewW, height: previewH }}
      >
        <canvas
          ref={canvasRef}
          width={Math.round(previewW * 2)}
          height={Math.round(previewH * 2)}
          className="w-full h-full"
          style={{ imageRendering: 'crisp-edges', filter: cssFilter }}
        />
      </div>
      <p className="text-center text-xs text-gray-600 mt-1.5">
        Final output preview
      </p>
    </div>
  );
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  cropBox: CropBox,
  playerWidth: number,
  playerHeight: number
) {
  if (video.videoWidth === 0 || video.videoHeight === 0) return;
  if (cropBox.w < 1 || cropBox.h < 1) return;

  // Scale from display px → source px
  const scaleX = video.videoWidth / playerWidth;
  const scaleY = video.videoHeight / playerHeight;

  const srcX = cropBox.x * scaleX;
  const srcY = cropBox.y * scaleY;
  const srcW = cropBox.w * scaleX;
  const srcH = cropBox.h * scaleY;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  try {
    ctx.drawImage(
      video,
      srcX, srcY, srcW, srcH,     // source region
      0, 0, canvas.width, canvas.height  // dest
    );
  } catch {
    // Ignore cross-origin / not-ready errors
  }
}
