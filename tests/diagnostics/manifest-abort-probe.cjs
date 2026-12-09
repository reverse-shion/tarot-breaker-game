"use strict";
// Does leaving the title while the Lumiere manifest fetch is in flight produce
// the CI page error? Holds that one response, then reloads. Needs :8765.
const { chromium, webkit } = require("playwright");
const engine = process.env.TB_BROWSER || "webkit";
const base = "http://127.0.0.1:8765";
(async () => {
  const browser = await ({ chromium, webkit })[engine].launch({ headless: true });
  try {
    for (const inFlight of [false, true]) {
      const context = await browser.newContext();
      // Keep the real-game manifest probe isolated from all off-origin traffic.
      await context.route(url => url.origin !== base, route => route.abort());
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", e => errors.push(e.name + " | " + e.message));
      let held = false;
      await page.route(url => url.origin === base && url.pathname.endsWith("/lumiere_sprite_manifest.json"), async route => {
        if (inFlight && !held) { held = true; await new Promise(r => setTimeout(r, 3000)); }
        await route.continue().catch(() => {});
      });
      const requested = page.waitForRequest("**/lumiere_sprite_manifest.json");
      const finished = inFlight ? null : page.waitForEvent("requestfinished", r => r.url().includes("lumiere_sprite_manifest"));
      await page.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
      await requested;
      await finished;
      await page.reload({ waitUntil: "load" });
      await page.waitForTimeout(4000);
      console.log("PROBE", JSON.stringify({ engine, inFlight, errors }));
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
