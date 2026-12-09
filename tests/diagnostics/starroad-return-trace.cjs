"use strict";
// Real game, real west exit, with per-handler timing. Needs http.server :8765.
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("playwright");
const { watchStall } = require("./stacks.cjs");
const engine = process.env.TB_BROWSER || "webkit";
const base = "http://127.0.0.1:8765";
const history = ["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"];
(async () => {
  const browser = await ({ chromium, webkit })[engine].launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
    await context.addInitScript(fs.readFileSync(path.join(__dirname, "trace-init.js"), "utf8"));
    await context.route(url => url.origin !== base, route => route.abort());
    const page = await context.newPage();
    page.on("console", m => { if (m.text().startsWith("TBTRACE ")) console.log(m.text()); });
    page.on("pageerror", e => console.log("PAGEERROR", JSON.stringify({ wall: Date.now(), url: page.url(), name: e.name, message: e.message })));
    await page.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
    await page.evaluate(state => { localStorage.setItem("tarot-breaker:progress-v1", JSON.stringify(state)); sessionStorage.clear(); },
      { version: 1, checkpoint: { mapId: "hoshisuna", spawnId: "west_entrance" }, companion: "joined_with_shion", completedEvents: history });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator("#continue").click({ timeout: 60000 });
    await page.waitForFunction(() => document.body?.classList.contains("scene-ready"), null, { timeout: 75000 });
    const stop = watchStall("starroad-return", 10000);
    try {
      await page.keyboard.down("ArrowLeft");
      await page.waitForURL("**/index.html?from=hoshisuna", { waitUntil: "commit", timeout: 150000 });
    } finally { stop(); await page.keyboard.up("ArrowLeft").catch(() => {}); }
    await page.waitForFunction(() => ["scene-ready", "scene-load-error"].some(c => document.body?.classList.contains(c)), null, { timeout: 75000 });
    console.log("RESULT", await page.evaluate(() => document.body.className));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
