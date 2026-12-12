// 截圖：以 headless Chrome 開啟場景，用 teaScene.seek(t) 停在各秒數各拍一張。
// 用法：node tools/snap.mjs <網址> <輸出資料夾> 0.5 1.1 3.9 …
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 9333;
const [url, outDir, ...times] = process.argv.slice(2);
if (!url || !outDir || !times.length) throw new Error("用法：node tools/snap.mjs <網址> <輸出資料夾> <秒數…>");

const profile = mkdtempSync(`${tmpdir()}/tea-snap-`);
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function pageSocket() {
  for (let i = 0; i < 50; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = targets.find(t => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error("Chrome 沒有回應");
}

try {
  const ws = new WebSocket(await pageSocket());
  await new Promise(resolve => ws.addEventListener("open", resolve, { once: true }));
  let nextId = 0;
  const pending = new Map(), logs = [];
  ws.addEventListener("message", ({ data }) => {
    const msg = JSON.parse(data);
    if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else if (msg.method === "Runtime.consoleAPICalled") logs.push(`${msg.params.type}: ${msg.params.args.map(a => a.value ?? a.description).join(" ")}`);
    else if (msg.method === "Runtime.exceptionThrown") logs.push(`exception: ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`);
  });
  const send = (method, params = {}) => new Promise(resolve => {
    const id = ++nextId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 576, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url });
  for (let i = 0; i < 50 && !(await evaluate("document.readyState === 'complete' && typeof teaScene === 'object'")); i++) await sleep(100);

  for (const t of times) {
    await evaluate(`teaScene.seek(${Number(t)})`);
    await evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))");
    const shot = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(`${outDir}/t${t}.png`, Buffer.from(shot.result.data, "base64"));
    console.log(`t=${t}s → ${outDir}/t${t}.png`);
  }
  logs.forEach(line => console.log(`[頁面] ${line}`));
  ws.close();
} finally {
  chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
