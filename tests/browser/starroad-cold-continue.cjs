"use strict";
// Browser regression: cold-session Continue to real Starroad and real Garden.
// Only localhost test data. Never seed a user's browser or send real AI traffic.
const assert = require("node:assert/strict");
const http = require("node:http");
const {spawnSync} = require("node:child_process");
const { chromium, webkit } = require("playwright");
const engine = process.env.TB_BROWSER || "chromium";
const base = process.env.TB_BASE || "http://127.0.0.1:8765";
const origin = new URL(base).origin;
const allowedRaw = /^https:\/\/(?:rawcdn\.githack\.com|raw\.githubusercontent\.com)\/reverse-shion\/tarot-breaker-game\//;
const key = "tarot-breaker:progress-v1";
const nativeLocal = process.env.TB_NATIVE_LOCAL === "1";
// Independent diagnostic: keep the original routed test and its result. The
// native localhost pass uses a deny-all proxy rather than WebKit interception.
// No remote HTTP(S) requests are forwarded, even if the game attempts one.
async function denyProxy(){
 const server=http.createServer((req,res)=>{console.log("PROXY DENIED",req.method,req.url);res.writeHead(403);res.end();});
 server.on("connect",(req,socket)=>{console.log("PROXY DENIED CONNECT",req.url);socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");});
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
 return server;
}
const history = ["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"];
(async()=>{
 if(nativeLocal && (base!=="http://127.0.0.1:8765" || process.env.TB_BASE)) throw Error("native diagnostic requires isolated localhost");
 const proxy=nativeLocal?await denyProxy():null;
 let browser,page;
 try {
  browser=await ({chromium,webkit})[engine].launch({headless:true,...(proxy?{proxy:{server:"http://127.0.0.1:"+proxy.address().port,bypass:"127.0.0.1"}}:{})});
  console.log("QA MODE",nativeLocal?"native-local-deny-proxy":"original-routed",engine);
  for(const rescued of [false,true]){
   const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
   // Local diagnostic only. Observe the native entry-envelope reads/writes;
   // preserve return values, exceptions, clock, storage bytes and all assertions.
   // Historical matched-control jobs retain their original pinned harness.
   if(!process.env.TB_BASE)await context.addInitScript(()=>{
    if(location.hostname!=="127.0.0.1")return;
    const key="tarot-breaker:runtime-entry:v1";
    function observe(action,raw){
     try{
      const now=Date.now();
      let envelope=null;
      try{if(raw!==null)envelope=JSON.parse(raw);}catch(_){}
      console.log("ENTRY ENVELOPE TRACE "+JSON.stringify({
       action,path:location.pathname+location.search,now,
       present:raw!==null,destination:envelope?.destination??null,
       issuedAt:envelope?.issuedAt??null,
       ageMs:Number.isFinite(envelope?.issuedAt)?now-envelope.issuedAt:null,
       readyState:document.readyState,elapsedMs:Math.round(performance.now())
      }));
     }catch(_){}
    }
    const get=Storage.prototype.getItem,set=Storage.prototype.setItem;
    Storage.prototype.getItem=function(...args){
     const raw=Reflect.apply(get,this,args);
     if(args[0]===key)observe("get",raw);
     return raw;
    };
    Storage.prototype.setItem=function(...args){
     const result=Reflect.apply(set,this,args);
     if(args[0]===key)observe("set",String(args[1]));
     return result;
    };
   });
   // Intercept only off-origin requests. Local traffic uses native browser caching/networking.
   if(!nativeLocal) await context.route(url=>url.origin!==origin && !(process.env.TB_BASE && allowedRaw.test(url.href)),route=>route.abort());
   page=await context.newPage();
   page.on("framenavigated",frame=>{if(frame===page.mainFrame())console.log("DOCUMENT NAVIGATED",frame.url());});
   page.on("domcontentloaded",()=>console.log("DOCUMENT DOMCONTENTLOADED",page.url()));
   page.on("load",()=>console.log("DOCUMENT LOAD",page.url()));
   page.on("response",r=>{if(r.request().resourceType()==="document")console.log("DOCUMENT RESPONSE",r.status(),r.url(),r.headers()["content-type"]||"");});
   page.on("pageerror",e=>console.log("PAGE ERROR",e.message));
   page.on("console",m=>{if(m.text().startsWith("ENTRY ENVELOPE TRACE "))console.log(m.text());else if(["error","warning"].includes(m.type()))console.log("CONSOLE",m.type(),m.text().slice(0,500));});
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
   if(page){console.log("FAILED URL",page.url());console.log("FAILED STATE",await page.evaluate(()=>({body:document.body?.className,readyState:document.readyState,title:document.title,bodyPreview:document.body?.innerText?.slice(0,240),continuePresent:!!document.getElementById("continue"),bootError:window.__lastGardenBootError||null,error:document.getElementById("load-error")?.textContent,transit:window.TarotGardenContinueTransit?.reason||null,runtimeEntryRejected:window.__tarotRuntimeEntryRejected===true,arrivalGuard:typeof window.failGardenArrival,loadedScripts:[...document.scripts].map(s=>s.getAttribute("src")).filter(Boolean),resources:performance.getEntriesByType("resource").map(r=>({name:r.name,initiator:r.initiatorType,duration:Math.round(r.duration)})).slice(-45)})).catch(()=>null));await page.screenshot({path:nativeLocal?"starroad-native-diagnostic-failure.png":"starroad-browser-failure.png",timeout:5000}).catch(()=>{});}
   throw e;
 }finally{try{await browser?.close();}finally{if(proxy)await new Promise(resolve=>proxy.close(resolve));}}
})().catch(e=>{
 console.error(e);
 if(engine==="webkit"&&!process.env.TB_BASE&&!nativeLocal){
  console.log("START INDEPENDENT NATIVE LOCAL DIAGNOSTIC (original failure retained)");
  const result=spawnSync(process.execPath,[__filename],{stdio:"inherit",env:{...process.env,TB_NATIVE_LOCAL:"1"},timeout:240000});
  console.log("NATIVE LOCAL DIAGNOSTIC RESULT",result.status,result.error?.message||"");
 }
 process.exitCode=1;
});
