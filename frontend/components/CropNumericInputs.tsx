'use client';

import React from 'react';
import { CropBox } from './CropOverlay';

interface CropNumericInputsProps {
  cropBox: CropBox;
  playerWidth: number;
  playerHeight: number;
  videoWidth: number;
  videoHeight: number;
  onChange: (box: CropBox) => void;
  onCenter: () => void;
  onReset: () => void;
}

export default function CropNumericInputs({
  cropBox,
  playerWidth,
  playerHeight,
  videoWidth,
  videoHeight,
  onChange,
  onCenter,
  onReset,
}: CropNumericInputsProps) {
  // Convert display px → source px for display
  const scaleX = videoWidth / playerWidth;
  const scaleY = videoHeight / playerHeight;

  const srcX = Math.round(cropBox.x * scaleX);
  const srcY = Math.round(cropBox.y * scaleY);
  const srcW = Math.round(cropBox.w * scaleX);
  const srcH = Math.round(cropBox.h * scaleY);

  // Convert source px input back to display px
  const handleChange = (field: 'x' | 'y' | 'w' | 'h', srcValue: number) => {
    const newBox = { ...cropBox };
    if (field === 'x') newBox.x = srcValue / scaleX;
    else if (field === 'y') newBox.y = srcValue / scaleY;
    else if (field === 'w') newBox.w = srcValue / scaleX;
    else if (field === 'h') newBox.h = srcValue / scaleY;
    onChange(newBox);
  };

  return (
    <div>
      <p className="text-xs font-medium text-gray-400 mb-2 uppercase tracking-wider">
        Crop Region <span className="text-gray-600 normal-case">(source pixels)</span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        {([['x', 'X', srcX], ['y', 'Y', srcY], ['w', 'W', srcW], ['h', 'H', srcH]] as const).map(
          ([field, label, value]) => (
            <div key={field} className="flex items-center gap-1.5">
              <span className="text-xs text-gray-500 w-4 shrink-0 font-mono">{label}</span>
              <input
                type="number"
                value={value}
                min={0}
                max={field === 'x' || field === 'w' ? videoWidth : videoHeight}
                onChange={(e) => handleChange(field, Number(e.target.value))}
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-violet-500 transition-colors"
              />
            </div>
          )
        )}
      </div>

      {/* Source resolution info */}
      <p className="text-xs text-gray-600 mt-2">
        Source: {videoWidth}×{videoHeight}px
      </p>

      {/* Quick action buttons */}
      <div className="flex gap-2 mt-3">
        <button
          onClick={onCenter}
          className="flex-1 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-gray-300 rounded-lg transition-all"
        >
          ⊞ Center
        </button>
        <button
          onClick={onReset}
          className="flex-1 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-gray-300 rounded-lg transition-all"
        >
          ↺ Reset
        </button>
      </div>
    </div>
  );
}
