import path from 'path';
import fs from 'fs';

/**
 * Generates real .cube LUT files so the ffmpeg `lut3d` filter can reference
 * them by name. LUTs are created from a per-channel lift/gamma/gain grade plus
 * a saturation coefficient, sampled on a 17^3 grid.
 *
 * Files are written to `<cwd>/luts` and referenced with a cwd-relative path
 * (`luts/<name>.cube`). This avoids spaces/colons, which ffmpeg's filtergraph
 * parser on Windows cannot reliably handle.
 */

const LUTS_DIR = path.join(process.cwd(), 'luts');
const LUT_SIZE = 17;

interface LutDefinition {
  name: string;
  lift: { r: number; g: number; b: number };
  gamma: { r: number; g: number; b: number };
  gain: { r: number; g: number; b: number };
  saturation: number;
}

export const LUT_DEFINITIONS: LutDefinition[] = [
  {
    name: 'filmic',
    lift: { r: 0.02, g: 0.0, b: -0.02 },
    gamma: { r: 0.92, g: 0.95, b: 0.98 },
    gain: { r: 1.05, g: 1.0, b: 0.96 },
    saturation: 1.05,
  },
  {
    name: 'teal_orange',
    lift: { r: -0.03, g: 0.0, b: 0.07 },
    gamma: { r: 0.95, g: 1.0, b: 1.0 },
    gain: { r: 1.08, g: 1.0, b: 0.92 },
    saturation: 1.12,
  },
  {
    name: 'vintage_fade',
    lift: { r: 0.09, g: 0.05, b: 0.0 },
    gamma: { r: 0.9, g: 0.93, b: 0.95 },
    gain: { r: 1.1, g: 1.04, b: 0.98 },
    saturation: 0.75,
  },
  {
    name: 'moody',
    lift: { r: -0.02, g: -0.04, b: 0.03 },
    gamma: { r: 1.05, g: 1.08, b: 1.1 },
    gain: { r: 0.98, g: 0.95, b: 1.0 },
    saturation: 0.9,
  },
  {
    name: 'vibrant',
    lift: { r: 0.0, g: 0.0, b: 0.0 },
    gamma: { r: 0.98, g: 0.98, b: 0.98 },
    gain: { r: 1.02, g: 1.02, b: 1.02 },
    saturation: 1.35,
  },
];

export const LUT_NAMES = LUT_DEFINITIONS.map((l) => l.name);

const clamp = (v: number) => Math.max(0, Math.min(1, v));

function gradeChannel(x: number, lift: number, gamma: number, gain: number): number {
  // Per-channel lift / gamma / gain:
  //   f(x) = lift + gain * pow(x, gamma)
  // lift > 0 fades shadows, gamma < 1 lifts midtones, gain scales everything.
  return clamp(lift + gain * Math.pow(x, gamma));
}

function generateCube(def: LutDefinition): string {
  const lines: string[] = [];
  lines.push(`TITLE "${def.name}"`);
  lines.push(`LUT_3D_SIZE ${LUT_SIZE}`);
  lines.push('DOMAIN_MIN 0.0 0.0 0.0');
  lines.push('DOMAIN_MAX 1.0 1.0 1.0');

  const steps = LUT_SIZE;
  const step = 1 / (steps - 1);

  for (let b = 0; b < steps; b++) {
    for (let g = 0; g < steps; g++) {
      for (let r = 0; r < steps; r++) {
        const ir = clamp(r * step);
        const ig = clamp(g * step);
        const ib = clamp(b * step);

        let or = gradeChannel(ir, def.lift.r, def.gamma.r, def.gain.r);
        let og = gradeChannel(ig, def.lift.g, def.gamma.g, def.gain.g);
        let ob = gradeChannel(ib, def.lift.b, def.gamma.b, def.gain.b);

        // Saturation toward luma (Rec.601 weights)
        const luma = ir * 0.299 + ig * 0.587 + ib * 0.114;
        or = clamp(luma + (or - luma) * def.saturation);
        og = clamp(luma + (og - luma) * def.saturation);
        ob = clamp(luma + (ob - luma) * def.saturation);

        lines.push(`${or.toFixed(6)} ${og.toFixed(6)} ${ob.toFixed(6)}`);
      }
    }
  }

  return lines.join('\n');
}

/**
 * Write all LUT .cube files to backend/luts if missing. Idempotent.
 */
export function ensureLuts(): void {
  if (!fs.existsSync(LUTS_DIR)) fs.mkdirSync(LUTS_DIR, { recursive: true });

  for (const def of LUT_DEFINITIONS) {
    const filePath = lutPathFor(def.name);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, generateCube(def), 'utf8');
    }
  }
}

export function lutPathFor(name: string): string {
  return path.join(LUTS_DIR, `${name}.cube`);
}

/**
 * Path safe to embed in an ffmpeg filtergraph (no spaces or colons).
 * Relies on the backend being launched from its own directory (cwd), which
 * is how `npm run dev` starts it.
 */
export function lutFilterRef(name: string): string {
  return path.relative(process.cwd(), lutPathFor(name)).replace(/\\/g, '/');
}
