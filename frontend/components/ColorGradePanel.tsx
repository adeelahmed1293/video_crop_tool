'use client';

import React from 'react';
import { ColorGrade, defaultColorGrade, GradePreset } from '@/store/videoStore';
import { GRADE_PRESETS, LUT_NAMES } from '@/lib/cropMath';

interface ColorGradePanelProps {
  grade: ColorGrade;
  durationSec: number;
  onChange: (grade: ColorGrade) => void;
}

export default function ColorGradePanel({ grade, durationSec, onChange }: ColorGradePanelProps) {
  const set = (patch: Partial<ColorGrade>) => onChange({ ...grade, ...patch });

  const pickPreset = (preset: GradePreset) => {
    // Presets and LUTs are mutually exclusive
    set({ preset, lut: preset !== 'none' ? null : grade.lut });
  };

  const pickLut = (lut: string | null) => {
    // Choosing a LUT clears the blend-based preset
    set({ lut, preset: lut ? ('none' as const) : grade.preset });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">Color &amp; Effects</p>
        <button
          onClick={() => set({ enabled: !grade.enabled })}
          className={`relative w-9 h-5 rounded-full transition-colors ${
            grade.enabled ? 'bg-violet-600' : 'bg-gray-700'
          }`}
        >
          <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
            grade.enabled ? 'translate-x-[1.125rem]' : 'translate-x-0.5'
          }`} />
        </button>
      </div>

      {!grade.enabled && (
        <p className="text-xs text-gray-600">Filters are disabled. Toggle to preview &amp; apply them.</p>
      )}

      {/* Presets */}
      <div>
        <p className="text-[11px] text-gray-500 mb-1.5 font-medium">Presets</p>
        <div className="grid grid-cols-3 gap-1.5">
          {GRADE_PRESETS.map((p) => {
            const active = grade.preset === p.value;
            return (
              <button
                key={p.value}
                onClick={() => pickPreset(p.value)}
                title={p.description}
                className={`py-1.5 text-[11px] rounded-lg border transition-all ${
                  active
                    ? 'bg-violet-600/30 border-violet-500 text-violet-200'
                    : 'bg-white/[0.03] border-white/10 text-gray-400 hover:bg-white/[0.06] hover:border-white/20 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* LUT */}
      <div>
        <p className="text-[11px] text-gray-500 mb-1.5 font-medium">Color LUT</p>
        <select
          value={grade.lut || ''}
          onChange={(e) => pickLut(e.target.value || null)}
          className="w-full bg-gray-900 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500"
        >
          <option value="">None</option>
          {LUT_NAMES.map((l) => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
        {grade.lut && (
          <div className="mt-2">
            <Slider
              label="LUT Strength"
              value={grade.lutIntensity}
              min={0}
              max={100}
              onChange={(v) => set({ lutIntensity: v })}
            />
          </div>
        )}
      </div>

      {/* Adjustments */}
      <div className="space-y-3">
        <p className="text-[11px] text-gray-500 font-medium">Adjustments</p>
        <Slider label="Brightness" value={grade.brightness} min={-100} max={100} onChange={(v) => set({ brightness: v })} />
        <Slider label="Contrast" value={grade.contrast} min={-100} max={100} onChange={(v) => set({ contrast: v })} />
        <Slider label="Saturation" value={grade.saturation} min={-100} max={100} onChange={(v) => set({ saturation: v })} />
        <Slider label="Exposure" value={grade.exposure} min={-100} max={100} onChange={(v) => set({ exposure: v })} />
        <Slider label="Temperature" value={grade.temperature} min={-100} max={100} onChange={(v) => set({ temperature: v })} />
        <Slider label="Sharpness" value={grade.sharpness} min={0} max={100} onChange={(v) => set({ sharpness: v })} />
      </div>

      {/* Effects */}
      <div className="space-y-3">
        <p className="text-[11px] text-gray-500 font-medium">Effects</p>
        <Slider label="Vignette" value={grade.vignette} min={0} max={100} onChange={(v) => set({ vignette: v })} />
        <Slider label="Blur" value={grade.blur} min={0} max={100} onChange={(v) => set({ blur: v })} />
        <Slider label="Film Grain" value={grade.grain} min={0} max={100} onChange={(v) => set({ grain: v })} />
      </div>

      {/* Fade */}
      <div className="space-y-3">
        <p className="text-[11px] text-gray-500 font-medium">Fade In / Out (seconds)</p>
        <FadeInput
          label="Fade In"
          value={grade.fadeInSec}
          max={durationSec}
          onChange={(v) => set({ fadeInSec: v })}
        />
        <FadeInput
          label="Fade Out"
          value={grade.fadeOutSec}
          max={durationSec}
          onChange={(v) => set({ fadeOutSec: v })}
        />
      </div>

      {/* Reset */}
      <button
        onClick={() => onChange(defaultColorGrade())}
        className="w-full py-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors border border-white/10 rounded-lg"
      >
        Reset filters
      </button>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-gray-400">{label}</span>
        <span className="text-[11px] text-gray-500 font-mono">{value > 0 ? `+${value}` : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 cursor-pointer"
        style={{ accentColor: '#8b5cf6' }}
      />
    </div>
  );
}

function FadeInput({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const steps = Math.max(1, Math.floor(max || 1));
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-gray-400">{label}</span>
        <span className="text-[11px] text-gray-500 font-mono">{value.toFixed(1)}s</span>
      </div>
      <input
        type="range"
        min={0}
        max={steps}
        step={0.5}
        value={Math.min(value, steps)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 cursor-pointer"
        style={{ accentColor: '#8b5cf6' }}
      />
    </div>
  );
}
