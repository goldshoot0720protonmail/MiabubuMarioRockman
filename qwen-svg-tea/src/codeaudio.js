// CodeAudio 解碼器：讀 <cosine> 量化係數與 <band> 噪聲包絡，逐窗做反 MDCT 後重疊相加。
const CodeAudio = (() => {
  const NS = "urn:audio-mdct";

  function seededRandom(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function decode(track) {
    const profile = /^mdct-r(\d+)-h(\d+)-q(\d+)$/.exec(track.getAttribute("profile") || "");
    if (!profile) throw new Error("不支援的 CodeAudio profile");
    const [rate, hop, qmax] = profile.slice(1).map(Number);
    const length = Number(track.getAttribute("samples"));
    const noiseGain = Number(track.getAttribute("noiseGain"));
    const peakLimit = Number(track.getAttribute("peak"));
    const frames = Math.ceil(length / hop) + 1;
    const frameOf = at => Math.round(parseFloat(at) * rate / hop);
    const coef = Array.from({ length: frames }, () => new Float64Array(hop));
    const coded = Array.from({ length: frames }, () => new Uint8Array(hop));

    for (const block of track.getElementsByTagNameNS(NS, "g")) {
      if (!block.hasAttribute("gainDb")) continue;
      const gainDb = Number(block.getAttribute("gainDb"));
      for (const row of block.getElementsByTagNameNS(NS, "cosine")) {
        const t = frameOf(row.getAttribute("at"));
        const scale = Math.pow(10, (gainDb + Number(row.getAttribute("gainOffsetDb"))) / 20);
        for (const run of row.getAttribute("bins").split(" ")) {
          const [start, values] = run.split(":");
          values.split(",").forEach((value, i) => {
            const q = Number(value), k = Number(start) + i;
            if (!q) return;
            coef[t][k] = Math.sign(q) * scale * Math.pow(Math.abs(q) / qmax, 2);
            coded[t][k] = 1;
          });
        }
      }
    }

    const random = seededRandom(20261211);
    for (const band of track.getElementsByTagNameNS(NS, "band")) {
      const lo = Number(band.getAttribute("lo")), hi = Number(band.getAttribute("hi"));
      const knots = band.getAttribute("knots").split(" ").map(pair => {
        const [at, level] = pair.split(":");
        return [frameOf(at), Number(level)];
      });
      for (let t = 0, i = 0; t < frames; t++) {
        while (i < knots.length - 2 && t > knots[i + 1][0]) i++;
        const [t0, l0] = knots[i], [t1, l1] = knots[i + 1];
        if (l0 <= -100 && l1 <= -100) continue;
        const level = l0 + (l1 - l0) * (t - t0) / (t1 - t0);
        const amplitude = noiseGain * Math.pow(10, level / 20) * Math.sqrt(3);
        for (let k = lo; k < hi; k++) if (!coded[t][k]) coef[t][k] = amplitude * (2 * random() - 1);
      }
    }
    return { rate, hop, length, peakLimit, samples: synthesize(coef, hop, length) };
  }

  // 第 t 窗以樣本 t·hop 為中心：y[n] = w[n]·Σ c[k]·cos(π(2n + 1 + hop)(2k + 1) / 4hop)
  function synthesize(coef, hop, length) {
    const width = 2 * hop, period = 8 * hop;
    const cos = Float64Array.from({ length: period }, (_, j) => Math.cos(Math.PI * j / (4 * hop)));
    const window = Float64Array.from({ length: width }, (_, n) => Math.sin(Math.PI * (n + 0.5) / width));
    const mix = new Float64Array(length + 3 * hop);
    const y = new Float64Array(width);
    coef.forEach((c, t) => {
      if (!c.some(v => v)) return;
      y.fill(0);
      for (let k = 0; k < hop; k++) {
        const a = c[k];
        if (!a) continue;
        const step = 2 * (2 * k + 1);
        for (let n = 0, j = ((1 + hop) * (2 * k + 1)) % period; n < width; n++) {
          y[n] += a * cos[j];
          j += step;
          if (j >= period) j -= period;
        }
      }
      for (let n = 0; n < width; n++) mix[t * hop + n] += y[n] * window[n];
    });
    return mix.slice(hop, hop + length);
  }

  function limit({ samples, peakLimit }) {
    let peak = 0;
    for (const v of samples) peak = Math.max(peak, Math.abs(v));
    const gain = peakLimit && peak > peakLimit ? peakLimit / peak : 1;
    return Float32Array.from(samples, v => v * gain);
  }

  return { NS, decode, limit };
})();
