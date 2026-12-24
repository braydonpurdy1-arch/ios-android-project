export function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

export function hannWindow(length: number): Float64Array {
  const w = new Float64Array(length);
  if (length === 1) {
    w[0] = 1;
    return w;
  }
  for (let i = 0; i < length; i += 1) {
    w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (length - 1)));
  }
  return w;
}

export function rms(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i] ?? 0;
    sum += v * v;
  }
  return Math.sqrt(sum / samples.length);
}

/** In-place radix-2 Cooley–Tukey FFT. Length must be a power of two. */
export function fftRadix2(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n !== im.length || n === 0 || (n & (n - 1)) !== 0) {
    throw new Error("FFT length must be a non-zero power of two.");
  }

  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!;
      re[i] = re[j]!;
      re[j] = tr;
      const ti = im[i]!;
      im[i] = im[j]!;
      im[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(angle);
    const wlenIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < half; j += 1) {
        const even = i + j;
        const odd = even + half;
        const tRe = wRe * re[odd]! - wIm * im[odd]!;
        const tIm = wRe * im[odd]! + wIm * re[odd]!;
        re[odd] = re[even]! - tRe;
        im[odd] = im[even]! - tIm;
        re[even] = re[even]! + tRe;
        im[even] = im[even]! + tIm;
        const nextRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextRe;
      }
    }
  }
}

export interface MagnitudeSpectrum {
  frequenciesHz: number[];
  magnitudes: number[];
  fftSize: number;
  sampleRateHz: number;
}

export function magnitudeSpectrum(
  samples: ArrayLike<number>,
  sampleRateHz: number,
  fftSize = 2048,
): MagnitudeSpectrum {
  if (!Number.isFinite(sampleRateHz) || sampleRateHz <= 0) {
    throw new Error("sampleRateHz must be a positive finite number.");
  }
  const size = nextPowerOfTwo(Math.max(16, Math.min(fftSize, 16384)));
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const window = hannWindow(Math.min(samples.length, size));
  const usable = Math.min(samples.length, size);
  let windowSum = 0;
  for (let i = 0; i < usable; i += 1) {
    const w = window[i] ?? 1;
    re[i] = (samples[i] ?? 0) * w;
    windowSum += w;
  }
  fftRadix2(re, im);
  const bins = size / 2;
  const frequenciesHz: number[] = [];
  const magnitudes: number[] = [];
  const scale = windowSum > 0 ? 2 / windowSum : 2 / size;
  for (let k = 0; k < bins; k += 1) {
    frequenciesHz.push((k * sampleRateHz) / size);
    const mag = Math.hypot(re[k]!, im[k]!) * (k === 0 ? scale / 2 : scale);
    magnitudes.push(mag);
  }
  return { frequenciesHz, magnitudes, fftSize: size, sampleRateHz };
}

export function dominantFrequencies(
  spectrum: MagnitudeSpectrum,
  count = 5,
  minHz = 5,
): { frequencyHz: number; magnitude: number }[] {
  const peaks: { frequencyHz: number; magnitude: number }[] = [];
  for (let i = 1; i < spectrum.magnitudes.length - 1; i += 1) {
    const mag = spectrum.magnitudes[i]!;
    const freq = spectrum.frequenciesHz[i]!;
    if (freq < minHz) continue;
    if (mag > (spectrum.magnitudes[i - 1] ?? 0) && mag >= (spectrum.magnitudes[i + 1] ?? 0)) {
      peaks.push({ frequencyHz: freq, magnitude: mag });
    }
  }
  peaks.sort((a, b) => b.magnitude - a.magnitude);
  return peaks.slice(0, count);
}

export function generateSine(
  frequencyHz: number,
  sampleRateHz: number,
  durationSec: number,
  amplitude = 1,
): Float64Array {
  const n = Math.floor(sampleRateHz * durationSec);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    out[i] = amplitude * Math.sin((2 * Math.PI * frequencyHz * i) / sampleRateHz);
  }
  return out;
}
