"use strict";
// Browser regression: cold-session Continue to real Starroad and real Garden.
// Only localhost test data. Never seed a user's browser or send real AI traffic.
const assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright");
const engine = process.env.TB_BROWSER || "chromium";
const base = process.env.TB_BASE || "http://127.0.0.1:8765";
const origin = new URL(base).origin;
const allowedRaw = /^https:\/\/(?:rawcdn\.githack\.com|raw\.githubusercontent\.com)\/reverse-shion\/tarot-breaker-game\//;
const key = "tarot-breaker:progress-v1";
const history = ["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"];
(async()=>{
 const browser=await ({chromium,webkit})[engine].launch({headless:true});
 let page;
 try {
  for(const rescued of [false,true]){
   const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
   // Intercept only off-origin requests. Local traffic uses native browser caching/networking.
   await context.route(url=>url.origin!==origin && !(process.env.TB_BASE && allowedRaw.test(url.href)),route=>route.abort());
   page=await context.newPage();
   page.on("pageerror",e=>console.log("PAGE ERROR",e.message));
   page.on("console",m=>{if(["error","warning"].includes(m.type()))console.log("CONSOLE",m.type(),m.text().slice(0,500));});
   page.on("requestfailed",r=>console.log("REQUEST FAILED",r.url().replace(origin,""),r.failure()?.errorText));
   page.on("response",r=>{if(r.status()>=400)console.log("HTTP",r.status(),r.url().replace(origin,""));});
   const state={version:1,checkpoint:{mapId:"hoshisuna",spawnId:"west_entrance"},companion:"joined_with_shion",completedEvents:[...history,...(rescued?["hoshisuna_caritas_rescued"]:[])]};
   await page.goto(base+"/index.html",{waitUntil:"domcontentloaded"});
   await page.evaluate(({key,state})=>{localStorage.setItem(key,JSON.stringify(state));sessionStorage.clear();},{key,state});
   await page.reload({waitUntil:"domcontentloaded"});
   await page.locator("#continue").click({timeout:60000});
   await page.waitForURL("**/hoshisuna-main.html?entry=continue",{waitUntil:"commit",timeout:60000});
   await page.waitForFunction(()=>document.body?.classList.contains("scene-ready")||document.body?.classList.contains("scene-load-error"),{},{timeout:75000});
   assert(await page.locator("body").evaluate(e=>e.classList.contains("scene-ready")),"Starroad boot: "+await page.locator("#load-error").textContent());
   assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).checkpoint.mapId,key),"hoshisuna");
   console.log("STARROAD READY",engine,"rescued="+rescued);
   // The real west exit is at x40; Continue spawn x108,y488.
   await page.keyboard.down("ArrowLeft");
   try{await page.waitForURL("**/index.html?from=hoshisuna",{waitUntil:"commit",timeout:30000});}finally{await page.keyboard.up("ArrowLeft").catch(()=>{});}
   await page.waitForFunction(()=>location.search==="?from=hoshisuna"&&(document.body?.classList.contains("scene-ready")||document.body?.classList.contains("scene-load-error")),{},{timeout:75000});
   const result=await page.evaluate(key=>({ready:document.body.classList.contains("scene-ready"),bootError:window.__lastGardenBootError||null,error:document.getElementById("load-error")?.textContent,checkpoint:JSON.parse(localStorage.getItem(key)).checkpoint,completedEvents:JSON.parse(localStorage.getItem(key)).completedEvents}),key);
   console.log("GARDEN RESULT",JSON.stringify(result));
   assert(result.ready,result.bootError||result.error);
   assert.deepEqual(result.checkpoint,{mapId:"star_gate_garden",spawnId:"east_gate"});
   assert.deepEqual(result.completedEvents,state.completedEvents);
   await context.close();
  }
 }catch(e){
   if(page){console.log("FAILED URL",page.url());console.log("FAILED STATE",await page.evaluate(()=>({body:document.body?.className,bootError:window.__lastGardenBootError||null,error:document.getElementById("load-error")?.textContent,transit:window.TarotGardenContinueTransit?.reason||null})).catch(()=>null));await page.screenshot({path:"starroad-browser-failure.png"}).catch(()=>{});}
   throw e;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
