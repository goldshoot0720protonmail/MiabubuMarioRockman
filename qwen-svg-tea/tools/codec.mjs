// CodeAudio 編碼器：16 kHz、步長 512（窗長 64 ms、步長 32 ms）的 MDCT，
// 每窗取最強的頻率序號量化成 q9 係數寫進 <cosine>，其餘能量以 <band> 噪聲包絡表示。
export const RATE = 16000;
export const HOP = 512;
export const QMAX = 9;
export const BAND_EDGES = [0, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512];

const W = 2 * HOP;
const PERIOD = 8 * HOP;
export const WINDOW = Float64Array.from({ length: W }, (_, n) => Math.sin(Math.PI * (n + 0.5) / W));
// cos(π/H·(n + 0.5 + H/2)(k + 0.5)) = cos(π·(2n + 1 + H)(2k + 1) / 4H)，查表週期 8H
const COS = Float64Array.from({ length: PERIOD }, (_, j) => Math.cos(Math.PI * j / (4 * HOP)));

export const frameCount = length => Math.ceil(length / HOP) + 1;
export const frameTime = t => `${(t * HOP * 1000 / RATE) / 1000}s`;

// 第 t 窗以樣本 t·H 為中心。係數乘 2/H，讓正弦波的係數約等於其振幅。
export function mdct(x) {
  const frames = [];
  const seg = new Float64Array(W);
  for (let t = 0; t < frameCount(x.length); t++) {
    const start = t * HOP - HOP;
    for (let n = 0; n < W; n++) {
      const s = start + n;
      seg[n] = s >= 0 && s < x.length ? x[s] * WINDOW[n] : 0;
    }
    const X = new Float64Array(HOP);
    for (let k = 0; k < HOP; k++) {
      const step = 2 * (2 * k + 1);
      let j = ((1 + HOP) * (2 * k + 1)) % PERIOD, sum = 0;
      for (let n = 0; n < W; n++) {
        sum += seg[n] * COS[j];
        j += step;
        if (j >= PERIOD) j -= PERIOD;
      }
      X[k] = sum * 2 / HOP;
    }
    frames.push(X);
  }
  return frames;
}

// 逐窗乘合成窗後疊加，回傳 [0, length) 的樣本。
export function synthesize(frames, length) {
  const out = new Float64Array(length + 3 * HOP);
  const y = new Float64Array(W);
  for (let t = 0; t < frames.length; t++) {
    y.fill(0);
    const X = frames[t];
    for (let k = 0; k < HOP; k++) {
      if (!X[k]) continue;
      const step = 2 * (2 * k + 1), a = X[k];
      let j = ((1 + HOP) * (2 * k + 1)) % PERIOD;
      for (let n = 0; n < W; n++) {
        y[n] += a * COS[j];
        j += step;
        if (j >= PERIOD) j -= PERIOD;
      }
    }
    for (let n = 0; n < W; n++) out[t * HOP + n] += y[n] * WINDOW[n];
  }
  return out.slice(HOP, HOP + length);
}
