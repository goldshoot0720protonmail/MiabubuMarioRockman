// 4.4 秒的音軌：「咦？」、「茶裡有榜首味！」與皇冠出現時的叮聲。
import { readWav } from "./wav.mjs";
import { RATE } from "./codec.mjs";

export const DURATION = 4.4;
export const CUES = { yi: 0.96, line: 1.6, crown: 3.3 };

function place(target, samples, at, gain = 1) {
  const start = Math.round(at * RATE);
  samples.forEach((v, i) => { if (start + i < target.length) target[start + i] += v * gain; });
}

function chime() {
  const out = new Float64Array(Math.round(0.9 * RATE));
  [[1568, 0], [2093, 0.06], [2637, 0.12]].forEach(([freq, delay]) => {
    for (let i = Math.round(delay * RATE); i < out.length; i++) {
      const t = i / RATE - delay;
      out[i] += 0.07 * Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / 0.22) * (1 - Math.exp(-t / 0.004));
    }
  });
  return out;
}

export function buildTrack(dir) {
  const length = Math.round(DURATION * RATE);
  const voice = new Float64Array(length);
  for (const name of ["yi", "line"]) {
    const wav = readWav(`${dir}/${name}.wav`);
    if (wav.rate !== RATE) throw new Error(`${name}.wav 需要 ${RATE} Hz`);
    place(voice, wav.samples, CUES[name], 0.9);
  }
  const mix = Float64Array.from(voice);
  place(mix, chime(), CUES.crown);
  return { voice, mix };
}

// 每 1/fps 秒的人聲 RMS，正規化到 0–1，用來對口型
export function mouthEnvelope(voice, fps = 25) {
  const size = Math.round(RATE / fps), levels = [];
  for (let i = 0; i < voice.length; i += size) {
    let sum = 0;
    for (let j = i; j < Math.min(voice.length, i + size); j++) sum += voice[j] ** 2;
    levels.push(Math.sqrt(sum / size));
  }
  const loud = [...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.97)];
  return levels.map(v => Math.min(1, v / loud));
}
