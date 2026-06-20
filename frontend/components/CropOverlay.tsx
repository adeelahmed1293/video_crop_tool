'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  clampCropBox,
  computeAspectHeight,
  computeAspectWidth,
} from '@/lib/cropMath';

export interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface CropOverlayProps {
  playerWidth: number;
  playerHeight: number;
  cropBox: CropBox;
  aspectRatio: string; // e.g. "16:9" or "custom"
  onChange: (box: CropBox) => void;
}

type HandleType =
  | 'nw' | 'n' | 'ne'
  | 'w'  |        'e'
  | 'sw' | 's' | 'se'
  | 'move';

const HANDLE_SIZE = 10;

function getHandleStyle(type: HandleType, box: CropBox): React.CSSProperties {
  const half = HANDLE_SIZE / 2;
  const positions: Record<string, { left?: number; right?: number; top?: number; bottom?: number }> = {
    nw: { left: -half, top: -half },
    n:  { left: box.w / 2 - half, top: -half },
    ne: { right: -half, top: -half },
    w:  { left: -half, top: box.h / 2 - half },
    e:  { right: -half, top: box.h / 2 - half },
    sw: { left: -half, bottom: -half },
    s:  { left: box.w / 2 - half, bottom: -half },
    se: { right: -half, bottom: -half },
  };
  return {
    position: 'absolute',
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    ...positions[type],
  };
}

function getCursor(type: HandleType): string {
  const cursorMap: Record<HandleType, string> = {
    nw: 'nwse-resize', n: 'ns-resize', ne: 'nesw-resize',
    w: 'ew-resize', e: 'ew-resize',
    sw: 'nesw-resize', s: 'ns-resize', se: 'nwse-resize',
    move: 'move',
  };
  return cursorMap[type];
}

export default function CropOverlay({
  playerWidth,
  playerHeight,
  cropBox,
  aspectRatio,
  onChange,
}: CropOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    handle: HandleType;
    startX: number;
    startY: number;
    startBox: CropBox;
  } | null>(null);

  const isLocked = aspectRatio !== 'custom';

  const applyAspectLock = useCallback(
    (box: CropBox, resizeDir: HandleType): CropBox => {
      if (!isLocked) return box;
      let { x, y, w, h } = box;
      // Derive height from width (always)
      if (resizeDir === 'n' || resizeDir === 's') {
        // User dragged vertically → derive width from height
        w = computeAspectWidth(h, aspectRatio);
      } else {
        // Horizontal or corner drag → derive height from width
        h = computeAspectHeight(w, aspectRatio);
      }
      return { x, y, w, h };
    },
    [isLocked, aspectRatio]
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent, handle: HandleType) => {
      e.preventDefault();
      e.stopPropagation();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      dragRef.current = {
        handle,
        startX: e.clientX,
        startY: e.clientY,
        startBox: { ...cropBox },
      };
    },
    [cropBox]
  );

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!dragRef.current) return;
      const { handle, startX, startY, startBox } = dragRef.current;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      let { x, y, w, h } = startBox;

      switch (handle) {
        case 'move':
          x = startBox.x + dx;
          y = startBox.y + dy;
          break;
        case 'se':
          w = Math.max(20, startBox.w + dx);
          h = Math.max(20, startBox.h + dy);
          break;
        case 'sw':
          w = Math.max(20, startBox.w - dx);
          x = startBox.x + startBox.w - w;
          h = Math.max(20, startBox.h + dy);
          break;
        case 'ne':
          w = Math.max(20, startBox.w + dx);
          h = Math.max(20, startBox.h - dy);
          y = startBox.y + startBox.h - h;
          break;
        case 'nw':
          w = Math.max(20, startBox.w - dx);
          x = startBox.x + startBox.w - w;
          h = Math.max(20, startBox.h - dy);
          y = startBox.y + startBox.h - h;
          break;
        case 'n':
          h = Math.max(20, startBox.h - dy);
          y = startBox.y + startBox.h - h;
          break;
        case 's':
          h = Math.max(20, startBox.h + dy);
          break;
        case 'e':
          w = Math.max(20, startBox.w + dx);
          break;
        case 'w':
          w = Math.max(20, startBox.w - dx);
          x = startBox.x + startBox.w - w;
          break;
      }

      let newBox = { x, y, w, h };

      // Apply aspect ratio lock if not just moving
      if (handle !== 'move') {
        newBox = applyAspectLock(newBox, handle);
      }

      // Clamp to player bounds
      newBox = clampCropBox(newBox.x, newBox.y, newBox.w, newBox.h, playerWidth, playerHeight);

      onChange(newBox);
    },
    [applyAspectLock, onChange, playerWidth, playerHeight]
  );

  const onPointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  useEffect(() => {
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [onPointerMove, onPointerUp]);

  const { x, y, w, h } = cropBox;

  const handles: HandleType[] = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'];

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden"
      style={{ pointerEvents: 'none' }}
    >
      {/* Dark overlay — 4 rectangles around the crop box */}
      {/* Top */}
      <div
        className="absolute bg-black/60"
        style={{ top: 0, left: 0, right: 0, height: y }}
      />
      {/* Bottom */}
      <div
        className="absolute bg-black/60"
        style={{ top: y + h, left: 0, right: 0, bottom: 0 }}
      />
      {/* Left */}
      <div
        className="absolute bg-black/60"
        style={{ top: y, left: 0, width: x, height: h }}
      />
      {/* Right */}
      <div
        className="absolute bg-black/60"
        style={{ top: y, left: x + w, right: 0, height: h }}
      />

      {/* Crop Box */}
      <div
        className="absolute"
        style={{
          left: x,
          top: y,
          width: w,
          height: h,
          pointerEvents: 'auto',
          cursor: getCursor('move'),
          border: '2px solid rgba(139, 92, 246, 0.9)',
          boxShadow: '0 0 0 1px rgba(139,92,246,0.3), inset 0 0 0 1px rgba(255,255,255,0.1)',
        }}
        onPointerDown={(e) => onPointerDown(e, 'move')}
      >
        {/* Rule of thirds grid lines */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute bg-white/15" style={{ left: '33.33%', top: 0, width: 1, bottom: 0 }} />
          <div className="absolute bg-white/15" style={{ left: '66.66%', top: 0, width: 1, bottom: 0 }} />
          <div className="absolute bg-white/15" style={{ left: 0, top: '33.33%', right: 0, height: 1 }} />
          <div className="absolute bg-white/15" style={{ left: 0, top: '66.66%', right: 0, height: 1 }} />
        </div>

        {/* Size indicator */}
        <div className="absolute -top-7 left-0 bg-violet-600/90 text-white text-xs px-2 py-0.5 rounded font-mono whitespace-nowrap pointer-events-none">
          {Math.round(w)} × {Math.round(h)}
        </div>

        {/* Resize Handles */}
        {handles.map((handle) => (
          <div
            key={handle}
            style={{
              ...getHandleStyle(handle, { x, y, w, h }),
              cursor: getCursor(handle),
              background: 'white',
              border: '2px solid rgba(139,92,246,0.9)',
              borderRadius: handle === 'n' || handle === 's' ? '2px' : handle === 'e' || handle === 'w' ? '2px' : '3px',
              pointerEvents: 'auto',
            }}
            onPointerDown={(e) => onPointerDown(e, handle)}
          />
        ))}
      </div>
    </div>
  );
}
