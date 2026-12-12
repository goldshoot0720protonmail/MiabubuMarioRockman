// 編碼音軌 → 用 SVG 內同一份解碼器還原 → 比對 SNR，並輸出 work/decoded.wav 供試聽。
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { buildTrack } from "./track.mjs";
import { encodeAudio } from "./encode.mjs";
import { parseXml } from "./fake-dom.mjs";
import { writeWav } from "./wav.mjs";

const root = new URL("..", import.meta.url).pathname;

export function loadDecoder() {
  return vm.runInNewContext(`${readFileSync(`${root}src/codeaudio.js`, "utf8")}\nCodeAudio;`, { Float32Array, Float64Array, Uint8Array, Math });
}

export function decodeMarkup(markup) {
  const CodeAudio = loadDecoder();
  const track = parseXml(markup).getElementsByTagNameNS(CodeAudio.NS, "audio")[0];
  const decoded = CodeAudio.decode(track);
  return { ...decoded, samples: CodeAudio.limit(decoded) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const options = JSON.parse(process.argv[2] || "{}");
  const { mix } = buildTrack(`${root}work`);
  const { markup, frames, rows } = encodeAudio(mix, options);
  const { samples, rate } = decodeMarkup(markup);
  let signal = 0, error = 0;
  mix.forEach((v, i) => { signal += v * v; error += (v - samples[i]) ** 2; });
  writeWav(`${root}work/original.wav`, rate, mix);
  writeWav(`${root}work/decoded.wav`, rate, samples);
  console.log(JSON.stringify({ options, frames, rows, lines: markup.split("\n").length,
    kb: +(Buffer.byteLength(markup) / 1024).toFixed(1), snrDb: +(10 * Math.log10(signal / error)).toFixed(1) }));
}
