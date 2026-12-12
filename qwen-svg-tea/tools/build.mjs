// 組裝 tea-scene.svg：場景與角色（CodeImage、CodeVideo）、字幕（CodeLanguage）、語音（CodeAudio）寫進同一份 SVG。
import { readFileSync, writeFileSync } from "node:fs";
import { buildTrack, mouthEnvelope, DURATION, CUES } from "./track.mjs";
import { encodeAudio } from "./encode.mjs";
import { decodeMarkup } from "./check-audio.mjs";
import { writeWav } from "./wav.mjs";

const root = new URL("..", import.meta.url).pathname;
const read = path => readFileSync(`${root}${path}`, "utf8").trim();
const AUDIO_OPTIONS = { maxBins: 96, minQ: 1 };

// 「茶裡有榜首味」各字在 line.wav 中的起音（秒），由音量包絡的谷底量得
const SYLLABLES = [0.03, 0.18, 0.33, 0.53, 0.73, 0.91];

// times="秒 秒 …" 展開成 dur、keyTimes 與 fill="freeze"；ease="in-out" 換成三次貝茲緩動
function expandTimeline(svg) {
  return svg.replace(/<(animate(?:Transform|Motion)?)\b([^>]*?)(\/?)>/g, (tag, name, body, selfClose) => {
    const attrs = Object.fromEntries([...body.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
    if (!("times" in attrs)) return tag;
    const { times: timeText, ease, ...rest } = attrs;
    const times = timeText.trim().split(/\s+/).map(Number);
    const values = rest.values.split(";");
    if (times.length !== values.length || times[0] !== 0 || times.at(-1) > DURATION ||
        times.some((t, i) => i && t <= times[i - 1])) throw new Error(`時間軸有誤：${tag}`);
    if (times.at(-1) < DURATION) { times.push(DURATION); values.push(values.at(-1)); }
    const out = { ...rest, dur: `${DURATION}s`, fill: "freeze", values: values.join(";"),
                  keyTimes: times.map(t => +(t / DURATION).toFixed(4)).join(";") };
    if (ease === "in-out") Object.assign(out, { calcMode: "spline", keySplines: Array(times.length - 1).fill("0.42 0 0.58 1").join(";") });
    return `<${name} ${Object.entries(out).map(([k, v]) => `${k}="${v}"`).join(" ")}${selfClose}>`;
  });
}

// 每 0.04 秒一個值：嘴巴張開的 ry 與說話時的點頭
function lipSync(voice) {
  const env = [...mouthEnvelope(voice, 25), 0];
  const smooth = env.map((_, i) => (env[Math.max(0, i - 1)] + env[i] + env[Math.min(env.length - 1, i + 1)]) / 3);
  const ry = env.map(v => +(0.8 + 5.2 * Math.pow(v, 0.75)).toFixed(1)).join(";");
  const bob = smooth.map(v => `0 ${+(1.4 * v).toFixed(1)}`).join(";");
  return {
    mouth: `<animate attributeName="ry" dur="${DURATION}s" fill="freeze" values="${ry}"/>`,
    bob: `<animateTransform attributeName="transform" type="translate" dur="${DURATION}s" fill="freeze" values="${bob}"/>`,
  };
}

// 字幕逐字彈出：全形字寬 = 字級，「咦」後空半格
function subtitle() {
  const size = 22, gap = size / 2;
  const cells = [{ ch: "咦", at: CUES.yi }, ...[..."茶裡有榜首味"].map((ch, i) => ({ ch, at: CUES.line + SYLLABLES[i], gold: "榜首".includes(ch) }))];
  const width = cells.length * size + gap;
  let x = 256 - width / 2;
  return cells.map((cell, i) => {
    const cx = x + size / 2;
    x += size + (i === 0 ? gap : 0);
    const begin = `${+cell.at.toFixed(2)}s`;
    return `<g transform="translate(${cx} 264)" visibility="hidden"><set attributeName="visibility" to="visible" begin="${begin}"/>` +
      `<g><animateTransform attributeName="transform" type="scale" values="0.3;1.18;1" keyTimes="0;0.6;1" begin="${begin}" dur="0.2s" fill="freeze"/>` +
      `<text y="8"${cell.gold ? ' fill="#ffd54a"' : ""}>${cell.ch}</text></g></g>`;
  }).join("\n  ");
}

const { voice, mix } = buildTrack(`${root}work`);
const audio = encodeAudio(mix, AUDIO_OPTIONS);
const decoded = decodeMarkup(audio.markup);
writeWav(`${root}work/decoded.wav`, decoded.rate, decoded.samples);

const sync = lipSync(voice);
const scene = ["defs", "room", "otter", "cup", "fx"].map(name => read(`src/parts/${name}.svg`)).join("\n")
  .replaceAll("{{MOUTH_ANIM}}", sync.mouth)
  .replace("{{BOB_ANIM}}", sync.bob)
  .replace("{{CROWN}}", read("src/parts/crown.svg"));
const caption = read("src/parts/subtitle.svg").replace("{{SUBTITLE}}", subtitle());

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 288" width="100%" height="100%" style="background:#0c0f14;cursor:pointer">
<title>茶裡有榜首味</title>
<desc>仿 Qwen-SVG 的單檔有聲動畫：水獺喝了一口茶，「咦？茶裡有榜首味！」接著茶裡跳出一頂皇冠。</desc>
<!-- CodeImage：以 <path>、漸層與 <g> 畫出房間、水獺與茶杯 -->
<!-- CodeVideo：<animateTransform>、<animate>、<set> 依秒數寫動作，總長 ${DURATION} 秒 -->
${expandTimeline(scene)}
<!-- CodeLanguage：字幕依語音的起音時間逐字彈出 -->
${caption}
<!-- CodeAudio：<cosine> 為各窗量化 MDCT 係數，<band> 為噪聲能量包絡，由下方 <script> 解碼後以 Web Audio 播放 -->
<metadata id="code-audio">
${audio.markup}
</metadata>
<script><![CDATA[
${read("src/codeaudio.js")}
${read("src/player.js")}
]]></script>
</svg>
`;

writeFileSync(`${root}tea-scene.svg`, svg);
console.log(JSON.stringify({ kb: +(Buffer.byteLength(svg) / 1024).toFixed(1), lines: svg.split("\n").length,
  audioKb: +(Buffer.byteLength(audio.markup) / 1024).toFixed(1), cosineRows: audio.rows }));
