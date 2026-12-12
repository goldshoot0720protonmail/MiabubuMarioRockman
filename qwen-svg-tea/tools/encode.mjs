// 把波形寫成 CodeAudio 標記：<g at gainDb> 區塊、<cosine> 量化係數、<band> 噪聲包絡。
import { mdct, frameCount, frameTime, RATE, HOP, QMAX, BAND_EDGES } from "./codec.mjs";

const OFF_DB = -100;
const db = v => 20 * Math.log10(Math.max(v, 1e-12));

// q 與振幅的對應：a = S·(|q|/9)²，S 為窗增益
export const dequantize = (q, scale) => Math.sign(q) * scale * (Math.abs(q) / QMAX) ** 2;

function binsAttribute(kept) {
  const runs = [];
  for (const [k, q] of kept) {
    const run = runs.at(-1);
    if (run && k === run.start + run.values.length) run.values.push(q);
    else if (run && k === run.start + run.values.length + 1) run.values.push(0, q);
    else runs.push({ start: k, values: [q] });
  }
  return runs.map(r => `${r.start}:${r.values.join(",")}`).join(" ");
}

// Ramer–Douglas–Peucker：保留誤差超過 tolerance dB 的轉折點
function simplify(points, tolerance) {
  const keep = new Set([0, points.length - 1]);
  const walk = (a, b) => {
    let worst = -1, index = -1;
    for (let i = a + 1; i < b; i++) {
      const u = (points[i][0] - points[a][0]) / (points[b][0] - points[a][0]);
      const d = Math.abs(points[i][1] - (points[a][1] + u * (points[b][1] - points[a][1])));
      if (d > worst) [worst, index] = [d, i];
    }
    if (worst > tolerance) { keep.add(index); walk(a, index); walk(index, b); }
  };
  walk(0, points.length - 1);
  return [...keep].sort((a, b) => a - b).map(i => points[i]);
}

export function encodeAudio(x, { maxBins = 48, minQ = 2, blockFrames = 8, silenceDb = -60,
                                 floorDb = -80, noiseGain = 0.7, tolerance = 4 } = {}) {
  const frames = mdct(x);
  const T = frameCount(x.length);
  const globalPeak = Math.max(...frames.map(X => Math.max(...X.map(Math.abs))));
  const silent = globalPeak * 10 ** (silenceDb / 20);
  const floor = db(globalPeak) + floorDb;
  const quantized = frames.map(() => new Int8Array(HOP));
  const blocks = [];

  for (let b = 0; b * blockFrames < T; b++) {
    const ts = [];
    for (let t = b * blockFrames; t < Math.min(T, (b + 1) * blockFrames); t++) ts.push(t);
    const peaks = ts.map(t => Math.max(...frames[t].map(Math.abs)));
    const blockPeak = Math.max(...peaks);
    if (blockPeak < silent) continue;
    const gainDb = Math.ceil(db(blockPeak));
    const rows = [];
    ts.forEach((t, i) => {
      if (peaks[i] < silent) return;
      const offset = Math.ceil(db(peaks[i])) - gainDb;
      const scale = 10 ** ((gainDb + offset) / 20);
      const X = frames[t];
      const order = [...X.keys()].sort((a, c) => Math.abs(X[c]) - Math.abs(X[a])).slice(0, maxBins);
      const kept = [];
      for (const k of order) {
        const q = Math.sign(X[k]) * Math.min(QMAX, Math.round(QMAX * Math.sqrt(Math.abs(X[k]) / scale)));
        if (Math.abs(q) >= minQ) kept.push([k, q]);
      }
      if (!kept.length) return;
      kept.sort((a, c) => a[0] - c[0]);
      for (const [k, q] of kept) quantized[t][k] = q;
      rows.push(`<cosine at="${frameTime(t)}" gainOffsetDb="${offset}" bins="${binsAttribute(kept)}"/>`);
    });
    if (rows.length) blocks.push(`<g at="${frameTime(ts[0])}" gainDb="${gainDb}">\n${rows.join("\n")}\n</g>`);
  }

  // 噪聲包絡：每頻帶、每窗中未被量化的係數之 RMS（dB），低於底噪視為關閉
  const bands = [];
  for (let i = 0; i + 1 < BAND_EDGES.length; i++) {
    const [lo, hi] = [BAND_EDGES[i], BAND_EDGES[i + 1]];
    const points = frames.map((X, t) => {
      let sum = 0, count = 0;
      for (let k = lo; k < hi; k++) if (!quantized[t][k]) { sum += X[k] ** 2; count++; }
      const level = count ? db(Math.sqrt(sum / count)) : OFF_DB;
      return [t, Math.round(Math.max(level, floor))];
    });
    const knots = simplify(points, tolerance)
      .map(([t, level]) => `${frameTime(t)}:${level <= floor ? OFF_DB : level}`);
    bands.push(`<band lo="${lo}" hi="${hi}" knots="${knots.join(" ")}"/>`);
  }

  const markup = `<audio xmlns="urn:audio-mdct" profile="mdct-r${RATE}-h${HOP}-q${QMAX}" rate="${RATE}" ` +
    `samples="${x.length}" duration="${x.length / RATE}s" noiseGain="${noiseGain}" peak="0.99">\n` +
    `<g id="mdct-main">\n${blocks.join("\n")}\n</g>\n<g id="mdct-background">\n${bands.join("\n")}\n</g>\n</audio>`;
  return { markup, frames: T, rows: blocks.join("\n").split("<cosine").length - 1 };
}
