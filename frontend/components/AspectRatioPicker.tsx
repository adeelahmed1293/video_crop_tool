'use client';

import React from 'react';
import { ASPECT_RATIOS } from '@/lib/cropMath';

interface AspectRatioPickerProps {
  value: string;
  onChange: (ratio: string) => void;
  customW?: number;
  customH?: number;
  onCustomChange?: (w: number, h: number) => void;
}

export default function AspectRatioPicker({
  value,
  onChange,
  customW = 1,
  customH = 1,
  onCustomChange,
}: AspectRatioPickerProps) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-400 mb-2 uppercase tracking-wider">Aspect Ratio</p>
      <div className="grid grid-cols-4 gap-1.5">
        {ASPECT_RATIOS.map((ratio) => (
          <button
            key={ratio.value}
            onClick={() => onChange(ratio.value)}
            title={ratio.description}
            className={`relative flex flex-col items-center justify-center p-2 rounded-lg border text-xs font-medium transition-all ${
              value === ratio.value
                ? 'bg-violet-600/30 border-violet-500 text-violet-200'
                : 'bg-white/[0.03] border-white/10 text-gray-400 hover:bg-white/[0.06] hover:border-white/20 hover:text-white'
            }`}
          >
            {/* Mini aspect ratio visualizer */}
            <RatioVisual ratio={ratio.value} active={value === ratio.value} />
            <span className="mt-1">{ratio.label}</span>
          </button>
        ))}
      </div>

      {/* Custom inputs */}
      {value === 'custom' && onCustomChange && (
        <div className="mt-3 flex items-center gap-2">
          <label className="text-xs text-gray-500">W</label>
          <input
            type="number"
            min={1}
            max={9999}
            value={customW}
            onChange={(e) => onCustomChange(Number(e.target.value), customH)}
            className="w-16 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-violet-500"
          />
          <span className="text-gray-500">:</span>
          <label className="text-xs text-gray-500">H</label>
          <input
            type="number"
            min={1}
            max={9999}
            value={customH}
            onChange={(e) => onCustomChange(customW, Number(e.target.value))}
            className="w-16 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-violet-500"
          />
        </div>
      )}
    </div>
  );
}

function RatioVisual({ ratio, active }: { ratio: string; active: boolean }) {
  if (ratio === 'custom') {
    return (
      <div className={`w-6 h-6 rounded border-2 ${active ? 'border-violet-400' : 'border-gray-600'} flex items-center justify-center`}>
        <span className="text-[8px]">✦</span>
      </div>
    );
  }

  const parts = ratio.split(':').map(Number);
  if (parts.length !== 2) return null;
  const [w, h] = parts;

  const maxDim = 20;
  let rw: number, rh: number;

  if (w >= h) {
    rw = maxDim;
    rh = Math.round((h / w) * maxDim);
  } else {
    rh = maxDim;
    rw = Math.round((w / h) * maxDim);
  }

  return (
    <div
      className={`border-2 rounded-sm ${active ? 'border-violet-400' : 'border-gray-600'}`}
      style={{ width: rw, height: rh, minWidth: 4, minHeight: 4 }}
    />
  );
}
