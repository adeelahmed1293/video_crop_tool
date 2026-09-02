import { ColorGrade } from '../types';
import { lutFilterRef } from './lutGenerator';

/**
 * Builds the ffmpeg `-vf` fragment (everything after the crop filter) that
 * applies color grading / look presets. Returns null when nothing should be
 * applied. Labeled filter graphs (split/blend) are emitted with `;` separators,
 * which ffmpeg parses as a single filtergraph.
 */

const PI = Math.PI;

function num(v: number): string {
  return Number(v.toFixed(3)).toString();
}

export function buildColorFilterChain(
  grade: ColorGrade,
  durationSec: number
): string | null {
  if (!grade.enabled) return null;

  const simple: string[] = [];

  // ---- Core adjustments (single eq filter) ----
  const eqParts: string[] = [];
  if (grade.brightness !== 0) {
    eqParts.push(`brightness=${num((grade.brightness / 100) * 0.5)}`);
  }
  if (grade.contrast !== 0) {
    eqParts.push(`contrast=${num(1 + (grade.contrast / 100) * 0.6)}`);
  }
  if (grade.saturation !== 0) {
    eqParts.push(`saturation=${num(1 + (grade.saturation / 100) * 1.5)}`);
  }
  if (grade.exposure !== 0) {
    // EV -> gamma. Positive exposure = brighter (gamma < 1).
    eqParts.push(`gamma=${num(Math.pow(2, (-grade.exposure / 100) * 1.2))}`);
  }
  if (eqParts.length > 0) simple.push(`eq=${eqParts.join(':')}`);

  // ---- White balance temperature ----
  if (grade.temperature !== 0) {
    const kelvin = Math.round(6500 - grade.temperature * 40);
    simple.push(`colortemperature=temperature=${kelvin}`);
  }

  // ---- Preset looks ----
  let vignetteBase = 0;
  switch (grade.preset) {
    case 'bw':
      simple.push('hue=s=0');
      break;
    case 'sepia':
      simple.push(
        'colorchannelmixer=rr=0.393:rg=0.769:rb=0.189:gr=0.349:gg=0.686:gb=0.168:br=0.272:bg=0.534:bb=0.131'
      );
      break;
    case 'vintage':
      simple.push(
        'eq=contrast=0.85:saturation=0.7:brightness=0.04,colorbalance=rs=0.14:rm=0.05:rh=0.08:bs=-0.08:bm=-0.02:bh=-0.05'
      );
      vignetteBase = PI / 5;
      break;
    case 'cinematic':
      simple.push(
        'eq=contrast=1.12:saturation=1.05,colorbalance=bs=0.16:bm=0.05:rh=0.14:rm=0.04'
      );
      vignetteBase = PI / 6;
      break;
    case 'vhs':
      simple.push(
        'format=yuv420p,chromashift=crh=6:cbh=6,noise=alls=14:allf=t+u,eq=contrast=1.08:saturation=1.35,hue=h=4'
      );
      vignetteBase = PI / 5;
      break;
  }

  // ---- Sharpness ----
  if (grade.sharpness > 0) {
    simple.push(`unsharp=5:5:${num((grade.sharpness / 100) * 1.5)}:5:5:0`);
  }

  // ---- Blur ----
  if (grade.blur > 0) {
    simple.push(`gblur=sigma=${num((grade.blur / 100) * 8)}`);
  }

  // ---- Film grain ----
  if (grade.grain > 0) {
    simple.push(`noise=alls=${Math.round((grade.grain / 100) * 18)}:allf=t+u`);
  }

  // ---- Vignette (preset base + slider adds) ----
  if (grade.vignette > 0 || vignetteBase > 0) {
    const angle = vignetteBase + (grade.vignette / 100) * (PI / 3);
    simple.push(`vignette=angle=${num(angle)}`);
  }

  // ---- Label-graph looks (blend-based) ----
  let graph: string | null = null;

  if (grade.lut) {
    const intensity = Math.min(1, Math.max(0.05, grade.lutIntensity / 100));
    const fileRef = lutFilterRef(grade.lut);
    graph = `split=2[a][b];[a]lut3d=file=${fileRef}:interp=tetrahedral[lut];[b][lut]blend=all_mode=overlay:all_opacity=${num(intensity)}`;
  } else {
    switch (grade.preset) {
      case 'glow':
        graph = `split=2[a][b];[a]gblur=sigma=8[glow];[b][glow]blend=all_mode=screen:all_opacity=${num(0.65)}`;
        break;
      case 'dreamy':
        graph =
          'split=2[a][b];[a]gblur=sigma=12[soft];[b]eq=brightness=0.05:saturation=1.12[base];[base][soft]blend=all_mode=screen:all_opacity=0.45';
        break;
      case 'lightleak':
        graph =
          'split=2[a][b];[b]colorbalance=rs=0.35:rm=0.22:rh=0.18:bs=-0.22:bm=-0.12:bh=-0.12,gblur=sigma=25[leak];[a]eq=contrast=0.92[base];[base][leak]blend=all_mode=screen:all_opacity=0.6';
        break;
    }
  }

  // ---- Fade in / out ----
  const fadeChain = buildFadeFilters(grade, durationSec);

  let chain = simple.join(',');
  if (graph) {
    chain = chain.length > 0 ? `${chain},${graph}` : graph;
  }
  if (fadeChain) {
    chain = chain.length > 0 ? `${chain},${fadeChain}` : fadeChain;
  }

  return chain.length > 0 ? chain : null;
}

function buildFadeFilters(grade: ColorGrade, durationSec: number): string | null {
  if (durationSec <= 0) return null;
  if (grade.fadeInSec <= 0 && grade.fadeOutSec <= 0) return null;

  // Clamp so fades never overlap or exceed the clip
  let fadeIn = Math.min(Math.max(0, grade.fadeInSec), Math.max(0, durationSec - 0.4));
  let fadeOut = Math.min(
    Math.max(0, grade.fadeOutSec),
    Math.max(0, durationSec - fadeIn - 0.2)
  );

  const parts: string[] = [];
  if (fadeIn > 0) parts.push(`fade=t=in:st=0:d=${num(fadeIn)}`);
  if (fadeOut > 0) parts.push(`fade=t=out:st=${num(durationSec - fadeOut)}:d=${num(fadeOut)}`);

  return parts.length > 0 ? parts.join(',') : null;
}
