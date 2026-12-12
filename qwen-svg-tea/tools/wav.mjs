// 16-bit PCM 單聲道 WAV 讀寫。
import { readFileSync, writeFileSync } from "node:fs";

export function readWav(path) {
  const buf = readFileSync(path);
  let offset = 12, rate = 0, data = null;
  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      const format = buf.readUInt16LE(body), channels = buf.readUInt16LE(body + 2), bits = buf.readUInt16LE(body + 14);
      if (format !== 1 || channels !== 1 || bits !== 16) throw new Error(`${path}: 需要 16-bit PCM 單聲道`);
      rate = buf.readUInt32LE(body + 4);
    } else if (id === "data") {
      data = buf.subarray(body, body + size);
    }
    offset = body + size + (size & 1);
  }
  if (!rate || !data) throw new Error(`${path}: 不是有效的 WAV`);
  const samples = new Float64Array(data.length >> 1);
  for (let i = 0; i < samples.length; i++) samples[i] = data.readInt16LE(i * 2) / 32768;
  return { rate, samples };
}

export function writeWav(path, rate, samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write("WAVEfmt ", 8, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  writeFileSync(path, buf);
}
