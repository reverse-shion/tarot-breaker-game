"use strict";
// Observation-only diagnostic copy. Never replace the required harness.
const fs = require("node:fs");
const assert = require("node:assert/strict");
let source = fs.readFileSync("tests/browser/starroad-cold-continue.cjs","utf8");
function insert(anchor, extra) {
  assert.equal(source.split(anchor).length,2,"anchor changed: "+anchor);
  source=source.replace(anchor,extra+anchor);
}
insert('   page=await context.newPage();', `   await context.addInitScript(()=>{
    if(location.hostname!=="127.0.0.1")return;
    const log=(event,detail={})=>console.log("MANIFEST TRACE "+JSON.stringify({event,path:location.pathname+location.search,wall:Date.now(),elapsed:Math.round(performance.now()),...detail}));
    log("init");
    addEventListener("pagehide",e=>log("pagehide",{persisted:e.persisted}));
    addEventListener("error",e=>log("window-error",{message:e.message,stack:e.error?.stack}));
    addEventListener("unhandledrejection",e=>log("rejection",{message:String(e.reason),stack:e.reason?.stack}));
   });
`);
insert('   page.on("framenavigated",', `   const trace=(event,detail={})=>console.log("MANIFEST TRACE "+JSON.stringify({event,wall:Date.now(),page:page.url(),...detail}));
   const manifest=r=>r.url().includes("/lumiere_sprite_manifest.json");
   const requestIds=new WeakMap();let seq=0;
   page.on("request",r=>{if(manifest(r)){requestIds.set(r,++seq);trace("request",{id:seq,url:r.url(),type:r.resourceType(),frame:r.frame().url()});}});
   page.on("response",r=>{if(manifest(r.request()))trace("response",{id:requestIds.get(r.request()),status:r.status(),headers:r.headers()});});
   page.on("requestfinished",r=>{if(manifest(r))trace("finished",{id:requestIds.get(r)});});
   page.on("requestfailed",r=>{if(manifest(r))trace("failed",{id:requestIds.get(r),failure:r.failure()});});
   page.on("pageerror",e=>trace("pageerror",{message:e.message,stack:e.stack}));
   page.on("console",m=>{if(m.text().startsWith("MANIFEST TRACE "))console.log(m.text());});
`);
insert('   await page.reload({waitUntil:"domcontentloaded"});', `   if(process.env.TB_MANIFEST_SETTLED==="1"){
    await page.waitForFunction(()=>document.body?.classList.contains("scene-ready")||document.body?.classList.contains("scene-load-error"),{},{timeout:75000});
    assert(await page.locator("body").evaluate(e=>e.classList.contains("scene-ready")),"diagnostic title boot");
   }
   trace("before-reload",await page.evaluate(()=>({body:document.body?.className,bootError:window.__lastGardenBootError||null})));
`);
insert('   await context.close();', `    trace("return-ui",await page.evaluate(()=>({body:document.body.className,hidden:document.getElementById("load-error")?.hidden,visible:!!document.getElementById("load-error")?.getClientRects().length,bootError:window.__lastGardenBootError||null})));
`.replace(/^    /gm,"   "));
fs.writeFileSync(process.argv[2],source);
