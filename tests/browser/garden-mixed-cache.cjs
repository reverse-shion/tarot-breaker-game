"use strict";
// Same-origin URL-keyed stale-cache simulation using exact old-main bytes.
// Positive controls reproduce the pre-fix mixed runtime. No actual user data.
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const {chromium}=require("playwright");
const base="http://127.0.0.1:8765";
const main="790996ae4a03825433f489b6136e42d767570c1a";
const before="5dc156211504154e769aefcec3ec9ae8c022ba80";
const key="tarot-breaker:progress-v1";
const history=["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"];
const targets=["garden-dev-bootstrap.js","garden-progress-observer.js","garden-east-passage.js","star-gate-public-bootstrap.js","garden-resume.js","garden-public-continue.js","garden-public-bootstrap.js","dev-checkpoints.js"];
const sources=["index.html","alenon.html","star-country-landing.html","garden-dev-bootstrap.js","stage3-dev-bootstrap.js"];
const git=(sha,file)=>execFileSync("git",["show",sha+":"+file],{maxBuffer:16*1024*1024});
const oldBytes=Object.fromEntries(targets.map(n=>[n,git(main,n)]));
const stale=new Map();
for(const source of sources){
 for(const m of git(main,source).toString("utf8").matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)){
  const url=new URL(m[1],base+"/"+source),name=url.pathname.split("/").pop();
  if(targets.includes(name))stale.set(url.href,{name,body:oldBytes[name]});
 }
}
for(const n of targets)assert([...stale.values()].some(v=>v.name===n),"missing actual main cache key: "+n);
const oldLoaders=new Map(["index.html","garden-dev-bootstrap.js","stage3-dev-bootstrap.js"].map(n=>[n,git(before,n)]));
const ready=page=>page.waitForFunction(()=>document.body?.classList.contains("scene-ready")||document.body?.classList.contains("scene-load-error"),null,{timeout:75000});
const inspect=page=>page.evaluate(()=>({ready:document.body.classList.contains("scene-ready"),failed:document.body.classList.contains("scene-load-error"),bootError:window.__lastGardenBootError||null,actor:window.TarotStage?.getState()?.actors?.shion||null}));
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const c of [{id:"pre-fix-single",spawn:"south_gate",fixed:false,single:true},{id:"pre-fix-all",spawn:"east_gate",fixed:false},{id:"fixed-south",spawn:"south_gate",fixed:true},{id:"fixed-east",spawn:"east_gate",fixed:true}]){
   const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
   const hits=[],errors=[],blocked=[];
   await context.route("**/*",route=>{
    const req=route.request(),u=new URL(req.url()),n=u.pathname.slice(1);
    if(u.origin!==base||!["GET","HEAD"].includes(req.method())){blocked.push(req.method()+" "+req.url());return route.abort();}
    const item=stale.get(u.href);
    if(item&&(!c.single||item.name==="garden-east-passage.js")){
     hits.push(item.name);
     return route.fulfill({status:200,contentType:"application/javascript",body:item.body});
    }
    if(!c.fixed&&oldLoaders.has(n))return route.fulfill({status:200,contentType:n.endsWith(".html")?"text/html":"application/javascript",body:oldLoaders.get(n)});
    return route.continue();
   });
   const page=await context.newPage();
   page.on("pageerror",e=>errors.push(e.message));
   try{
    await page.goto(base+"/index.html",{waitUntil:"domcontentloaded"});
    await ready(page);assert.equal((await inspect(page)).ready,true,"initial title must boot");
    const saved={version:1,checkpoint:{mapId:"star_gate_garden",spawnId:c.spawn},companion:"joined_with_shion",completedEvents:history};
    await page.evaluate(({key,saved})=>{localStorage.setItem(key,JSON.stringify(saved));sessionStorage.clear();},{key,saved});
    await page.reload({waitUntil:"domcontentloaded"});await ready(page);
    assert.equal((await inspect(page)).ready,true,"reloaded title must boot");
    await page.locator("#continue").click({timeout:60000});
    await page.waitForURL("**/index.html?entry=continue",{waitUntil:"commit",timeout:60000});
    await ready(page);
    if(c.id==="pre-fix-all"){
     const actual=await inspect(page);assert.equal(actual.ready,false);assert.equal(actual.failed,true);assert.match(actual.bootError||"",/garden-continue-spawn-invalid/);
     assert(hits.includes("garden-dev-bootstrap.js"),"all-cache positive control must hit old loader");
    }else if(c.id==="pre-fix-single"){
     assert(hits.includes("garden-east-passage.js"),"single-cache positive control must hit old passage");
     if(!errors.some(x=>/crossesEastExit is not a function/.test(x))){
      const error=page.waitForEvent("pageerror",{predicate:e=>/crossesEastExit is not a function/.test(e.message),timeout:10000});
      await page.keyboard.down("ArrowUp");
      try{await error;}finally{await page.keyboard.up("ArrowUp");}
     }
     assert(errors.some(x=>/crossesEastExit is not a function/.test(x)));
    }else{
     const actual=await inspect(page);assert.equal(actual.ready,true);assert.equal(actual.bootError,null);
     assert.deepEqual(hits,[],"fixed runtime must miss every stale main URL");
     assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),saved);
     if(c.spawn==="east_gate"){
      await page.keyboard.down("ArrowRight");
      try{await page.waitForURL("**/hoshisuna-main.html?from=garden",{waitUntil:"commit",timeout:60000});}finally{await page.keyboard.up("ArrowRight").catch(()=>{});}
      await ready(page);assert.equal((await inspect(page)).ready,true);
     }else{
      assert(actual.actor,"Garden actor bridge unavailable");
      await page.keyboard.down("ArrowUp");
      try{await page.waitForFunction(start=>{const p=window.TarotStage?.getState()?.actors?.shion;return p&&Math.hypot(p.x-start.x,p.y-start.y)>8;},actual.actor,{timeout:10000});}finally{await page.keyboard.up("ArrowUp");}
     }
     assert.deepEqual(errors,[],"uncaught page errors in corrected runtime");
    }
    assert.deepEqual(blocked.filter(s=>/POST|gemini|generativelanguage|openai/i.test(s)),[],"AI/network attempt");
    console.log("MIXED CACHE PASS",JSON.stringify({id:c.id,hits,errors,actual:await inspect(page)}));
   }catch(e){
    console.error("MIXED CACHE FAILURE",JSON.stringify({id:c.id,hits,errors,actual:await inspect(page).catch(()=>null)}));
    await page.screenshot({path:"starroad-browser-failure.png",timeout:5000}).catch(()=>{});throw e;
   }finally{await context.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
