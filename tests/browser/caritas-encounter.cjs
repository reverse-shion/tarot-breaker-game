"use strict";
// Real browser smoke: no runtime patches, no state mutation except synthetic
// Progress in a fresh, isolated browser. Read-only stage/camera observations.
const assert=require("node:assert/strict"),path=require("node:path");
const {chromium}=require("playwright");
const nav=require(path.resolve("navigation.js"));
const api=require(path.resolve("hoshisuna-caritas-collision.js"));
const collision=api.wrap(nav.createCollision(require(path.resolve("assets/events/hoshisuna/map/starroad-collision.json"))));
const navigator=nav.createNavigator(collision,16);
const base="http://127.0.0.1:8765",key="tarot-breaker:progress-v1";
const history=["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"];
const query="?dev=hoshisuna&battle=tactical&preview=encounter&camera=a02";
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const state=page=>page.evaluate(()=>({encounter:window.CaritasEncounterDebug?.getState(),stage:window.TarotStage?.getState(),ready:document.body.classList.contains("scene-ready")}));
async function boot(page){
 await page.waitForFunction(()=>document.body?.classList.contains("scene-ready")||document.body?.classList.contains("scene-load-error"),null,{timeout:75000});
 assert((await state(page)).ready,"map failed to load");
 await page.waitForFunction(()=>window.CaritasEncounterDebug?.getState().sceneReady===true,null,{timeout:15000});
}
async function tap(page,target){
 const screen=await page.evaluate(p=>{
  // Starroad does not expose the Stage3-only cinematic camera bridge.
  // The real draw loop publishes the exact map translation, zoom and size
  // as CSS. Read those values without enabling debug or modifying runtime.
  const map=document.getElementById("map-layer"),r=document.getElementById("game").getBoundingClientRect();
  const m=new DOMMatrixReadOnly(map.style.transform);
  const w=parseFloat(map.style.width),h=parseFloat(map.style.height);
  if(![w,h,m.a,m.d,m.e,m.f].every(Number.isFinite)||w<=0||h<=0||m.a<=0||m.d<=0)throw Error("invalid map transform");
  return {x:r.left+p.x*w/1448*m.a+m.e,y:r.top+p.y*h/1086*m.d+m.f,left:r.left,top:r.top,right:r.right,bottom:r.bottom};
 },target);
 assert(screen.x>screen.left&&screen.x<screen.right&&screen.y>screen.top&&screen.y<screen.bottom,"tap outside viewport "+JSON.stringify({target,screen}));
 await page.touchscreen.tap(screen.x,screen.y);
}
async function walk(page,target){
 const origin=(await state(page)).stage.actors.shion;
 const route=navigator.findPath(origin,target);
 assert(route,"missing legal route "+JSON.stringify({origin,target}));
 let previous=origin;
 for(const end of route.points.slice(1)){
  const n=Math.max(1,Math.ceil(dist(previous,end)/80));
  for(let i=1;i<=n;i++){
   const p={x:previous.x+(end.x-previous.x)*i/n,y:previous.y+(end.y-previous.y)*i/n};
   if(dist((await state(page)).stage.actors.shion,p)<=9)continue;
   await tap(page,p);
   await page.waitForFunction(p=>{
    const s=window.TarotStage.getState().actors.shion,e=window.CaritasEncounterDebug.getState();
    return Math.hypot(s.x-p.x,s.y-p.y)<=9||e.story!=="idle";
   },p,{timeout:12000});
   if((await state(page)).encounter.story!=="idle")return;
  }
  previous=end;
 }
}
async function verifyChoice(page,label){
 await page.waitForFunction(()=>["notice","choice"].includes(window.CaritasEncounterDebug.getState().story),null,{timeout:25000});
 const s=await state(page);
 assert(dist(s.stage.actors.shion,api.APPROACH_STAGE)<.01,"Shion mark");
 assert(dist(s.stage.actors.shiopon,api.APPROACH_COMPANION)<.01,"Shiopon mark");
 assert.equal(s.stage.motions.shion,null);assert.equal(s.stage.motions.shiopon,null);
 assert.equal(s.encounter.owned,true);
 for(let i=0;i<12;i++){
  if(await page.locator("#caritas-interaction-inspect").isVisible())break;
  await page.locator("#dialogue-advance").click({timeout:5000});
  await page.waitForTimeout(180);
 }
 await page.locator("#caritas-interaction-inspect").waitFor({state:"visible",timeout:10000});
 console.log("CHOICE PASS",label,JSON.stringify(await state(page)));
 await page.screenshot({path:"caritas-"+label+".png"});
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const mode of ["preview","public-continue"]){
   const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
   const blocked=[],errors=[];
   await context.route("**/*",route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==base||!["GET","HEAD"].includes(req.method())){blocked.push(req.method()+" "+req.url());return route.abort();}
    return route.continue();
   });
   const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
   page.on("console",m=>{if(["warning","error"].includes(m.type()))console.log("CONSOLE",m.text().slice(0,300));});
   try{
    if(mode==="preview"){
     await page.goto(base+"/hoshisuna-main.html"+query,{waitUntil:"domcontentloaded"});
    }else{
     await page.goto(base+"/index.html",{waitUntil:"domcontentloaded"});
     await page.evaluate(({key,history})=>{localStorage.setItem(key,JSON.stringify({version:1,checkpoint:{mapId:"hoshisuna",spawnId:"west_entrance"},companion:"joined_with_shion",completedEvents:history}));sessionStorage.clear();},{key,history});
     await page.reload({waitUntil:"domcontentloaded"});
     await page.locator("#continue").click({timeout:60000});
     await page.waitForURL("**/hoshisuna-main.html?entry=continue",{waitUntil:"commit",timeout:60000});
    }
    await boot(page);
    const before=await page.evaluate(key=>localStorage.getItem(key),key);
    console.log("READY",mode,JSON.stringify(await state(page)));
    await walk(page,{x:1055,y:365});
    assert.equal((await state(page)).encounter.story,"idle");
    await tap(page,{x:1048,y:345});
    await verifyChoice(page,mode+"-first");
    await page.getByRole("button",{name:"離れる",exact:true}).click();
    await page.waitForFunction(()=>window.CaritasEncounterDebug.getState().story==="idle",null,{timeout:10000});
    await walk(page,{x:1055,y:365});
    assert.equal((await state(page)).encounter.story,"idle");
    await tap(page,{x:1048,y:345});
    await verifyChoice(page,mode+"-repeat");
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before,"Progress changed before rescue");
    assert.deepEqual(errors,[],"uncaught page errors");
    assert.deepEqual(blocked.filter(s=>/POST|gemini|generativelanguage|openai/i.test(s)),[],"AI/network attempt");
    console.log("SCOPED BROWSER PASS",mode,"external-blocked",JSON.stringify(blocked));
   }catch(e){
    console.log("FAILED",mode,page.url(),JSON.stringify(await state(page).catch(()=>null)),JSON.stringify(errors),JSON.stringify(blocked));
    await page.screenshot({path:"caritas-"+mode+"-failure.png",timeout:5000}).catch(()=>{});throw e;
   }finally{await context.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
