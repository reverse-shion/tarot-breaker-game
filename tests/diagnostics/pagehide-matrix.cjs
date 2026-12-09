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
const mp3 = fs.readFileSync(path.join(root, "assets/audio/bgm/hoshisuna-star-memory-time-prayer.mp3"));
const trace = fs.readFileSync(path.join(__dirname, "trace-init.js"), "utf8");
// media: none | idle (preload only) | pending (leave right after play) | playing
// action in pagehide: nothing | pause | mute+pause
const cases = [
  ["none", "nothing"], ["idle", "nothing"], ["idle", "pause"],
  ["pending", "nothing"], ["pending", "pause"], ["pending", "mute+pause"],
  ["playing", "nothing"], ["playing", "pause"], ["playing", "mute+pause"],
];
const html = (media, action) => `<!doctype html><meta charset="utf-8"><button id="go">go</button><script>
const a = ${media === "none" ? "null" : '(()=>{const a=new Audio("/bgm.mp3");a.loop=true;a.preload="auto";return a;})()'};
addEventListener("pagehide", () => {
  if (!a) return;
  if (${JSON.stringify(action)} === "mute+pause") a.muted = true;
  if (${JSON.stringify(action)} !== "nothing") a.pause();
});
document.getElementById("go").onclick = () => {
  const leave = () => location.assign("/next.html");
  if (${JSON.stringify(media)} === "playing") { a.onplaying = () => setTimeout(leave, 300); a.play(); return; }
  if (${JSON.stringify(media)} === "pending") a.play().catch(() => {});
  leave();
};
</script>`;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/bgm.mp3") {
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || "");
    const from = m ? +m[1] : 0, to = m && m[2] ? +m[2] : mp3.length - 1;
    res.writeHead(m ? 206 : 200, { "content-type": "audio/mpeg", "accept-ranges": "bytes",
      "content-length": to - from + 1, ...(m ? { "content-range": `bytes ${from}-${to}/${mp3.length}` } : {}) });
    return res.end(mp3.subarray(from, to + 1));
  }
  res.writeHead(200, { "content-type": "text/html" });
  res.end(url.pathname === "/next.html" ? "<!doctype html>next" : html(url.searchParams.get("m"), url.searchParams.get("a")));
});
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await ({ chromium, webkit })[engine].launch({ headless: true });
  const summary = [];
  try {
    for (const [media, action] of cases) {
      for (let run = 1; run <= Number(process.env.TB_RUNS || 3); run++) {
        const context = await browser.newContext();
        await context.addInitScript(trace);
        const page = await context.newPage();
        const label = `${media}/${action}#${run}`;
        page.on("console", m => { if (m.text().startsWith("TBTRACE ")) console.log(label, m.text()); });
        const result = { media, action, run };
        try {
          await page.goto(`${base}/case.html?m=${media}&a=${encodeURIComponent(action)}`);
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
  } finally { await browser.close(); server.close(); }
  console.table(summary);
  // A probe, not a gate: exit non-zero only if a case could not be measured.
  if (summary.some(r => r.error)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(1); });
