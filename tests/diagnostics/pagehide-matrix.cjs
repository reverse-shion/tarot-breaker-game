"use strict";
// Minimal reproduction outside the game: which media state + pagehide action
// delays the next document? One localhost page, the real Starroad BGM bytes.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium, webkit } = require("playwright");
const { watchStall } = require("./stacks.cjs");
const engine = process.env.TB_BROWSER || "webkit";
const root = path.resolve(__dirname, "../..");
// Optional duration controls, never used by the production runtime.
const audioPath = process.env.TB_AUDIO || path.join(root, "assets/audio/bgm/hoshisuna-star-memory-time-prayer.mp3");
const mp3 = fs.readFileSync(audioPath);
const audioType = audioPath.endsWith(".wav") ? "audio/wav" : "audio/mpeg";
const audioUrl = audioType === "audio/wav" ? "/bgm.wav" : "/bgm.mp3";
const only = process.env.TB_ONLY ? new Set(process.env.TB_ONLY.split(",")) : null;
const trace = fs.readFileSync(path.join(__dirname, "trace-init.js"), "utf8");
// media: none | idle (preload only) | pending (leave right after play) | playing
// action in pagehide: nothing | pause | mute+pause
const cases = [
  ["none", "nothing"], ["idle", "nothing"], ["idle", "pause"],
  ["pending", "nothing"], ["pending", "pause"], ["pending", "mute+pause"],
  ["playing", "nothing"], ["playing", "pause"], ["playing", "mute+pause"],
];
const compareLoop = process.env.TB_LOOP_COMPARE === "1";
const html = (media, action, loop) => `<!doctype html><meta charset="utf-8"><button id="go">go</button><script>
const a = ${media === "none" ? "null" : '(()=>{const a=new Audio('+JSON.stringify(audioUrl)+');a.loop='+JSON.stringify(loop)+';a.preload="auto";return a;})()'};
const mediaState = phase => console.log("TBTRACE " + JSON.stringify({event:"matrix-media",phase,wall:Date.now(),loop:a?.loop,duration:a?.duration,currentTime:a?.currentTime,paused:a?.paused,muted:a?.muted,readyState:a?.readyState,networkState:a?.networkState,error:a?.error?.code??null}));
if (a) a.addEventListener("loadedmetadata",()=>mediaState("metadata"));
addEventListener("pagehide", () => {
  if (!a) return;
  if (${JSON.stringify(action)} === "mute+pause") a.muted = true;
  if (${JSON.stringify(action)} !== "nothing") a.pause();
});
document.getElementById("go").onclick = () => {
  mediaState("click");
  const leave = () => { mediaState("leave"); location.assign("/next.html"); };
  if (${JSON.stringify(media)} === "playing") { a.onplaying = () => { mediaState("playing"); setTimeout(leave, 300); }; a.play(); return; }
  if (${JSON.stringify(media)} === "pending") a.play().catch(() => {});
  leave();
};
</script>`;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === audioUrl) {
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || "");
    const from = m ? +m[1] : 0, to = m && m[2] ? +m[2] : mp3.length - 1;
    res.writeHead(m ? 206 : 200, { "content-type": audioType, "accept-ranges": "bytes",
      "content-length": to - from + 1, ...(m ? { "content-range": `bytes ${from}-${to}/${mp3.length}` } : {}) });
    return res.end(mp3.subarray(from, to + 1));
  }
  res.writeHead(200, { "content-type": "text/html" });
  res.end(url.pathname === "/next.html" ? "<!doctype html>next" : html(url.searchParams.get("m"), url.searchParams.get("a"), url.searchParams.get("loop") !== "false"));
});
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await ({ chromium, webkit })[engine].launch({ headless: true });
  const summary = [];
  try {
    for (const [media, action] of cases) {
      if (only && !only.has(`${media}/${action}`)) continue;
      for (let run = 1; run <= Number(process.env.TB_RUNS || 3); run++) {
        for (const loop of compareLoop ? (run % 2 ? [true, false] : [false, true]) : [true]) {
        const context = await browser.newContext();
        await context.addInitScript(trace);
        const page = await context.newPage();
        const label = `${media}/${action}#${run} loop=${loop}`;
        page.on("console", m => { if (m.text().startsWith("TBTRACE ")) console.log(label, m.text()); });
        const result = { media, action, run, loop, audio: path.basename(audioPath) };
        try {
          await page.goto(`${base}/case.html?m=${media}&a=${encodeURIComponent(action)}&loop=${loop}`);
          if (media === "idle" || media === "playing") await page.waitForTimeout(1000);
          const stop = watchStall(label, 10000);
          const start = Date.now();
          try {
            await page.locator("#go").click({ noWaitAfter: true });
            await page.waitForURL("**/next.html", { waitUntil: "commit", timeout: 120000 });
          } finally { stop(); }
          result.ms = Date.now() - start;
          await page.waitForTimeout(300); // let the next document print the carried trace
        } catch (e) { result.error = e.message.split("\n")[0]; }
        summary.push(result);
        console.log("MATRIX", JSON.stringify(result));
        await context.close();
        }
      }
    }
  } finally { await browser.close(); server.close(); }
  console.table(summary);
  // A probe, not a gate: exit non-zero only if a case could not be measured.
  if (summary.some(r => r.error)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(1); });
