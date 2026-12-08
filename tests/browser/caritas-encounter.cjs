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
 // Arrival is within 8 world pixels; the camera continues easing after the
 // actor stops. A real touch must be calculated from a stable drawn frame.
 // Do not retry a failed move or loosen any arrival/encounter assertion.
 await page.evaluate(()=>new Promise((resolve,reject)=>{
  let prev=null,stableSince=null;
  const start=performance.now();
  function frame(now){
   const map=document.getElementById("map-layer");
   const p=window.TarotStage.getState().actors.shion;
   const m=new DOMMatrixReadOnly(map.style.transform);
   const cur=[p.x,p.y,m.a,m.d,m.e,m.f];
   const unchanged=prev&&cur.every((v,i)=>Math.abs(v-prev[i])<0.02);
   if(unchanged){if(stableSince===null)stableSince=now;if(now-stableSince>=160){resolve();return;}}
   else stableSince=null;
   prev=cur;
   if(now-start>8000){reject(Error("actor/map did not settle before input"));return;}
   requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
 }));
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
 console.log("TAP",JSON.stringify({from:(await state(page)).stage.actors.shion,target,screen:{x:screen.x,y:screen.y}}));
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

// A separate integration job extends (does not replace) the passed encounter
// assertions. All battle actions are normal UI clicks; no battle injection.
const full=process.env.TB_BATTLE_ENDING==="1";
async function advanceUntil(page,label,predicate,timeout=180000){
 const until=Date.now()+timeout;
 while(Date.now()<until){
  const snapshot=await state(page);
  if(predicate(snapshot))return snapshot;
  assert(!snapshot.encounter?.saveBlocked&&!snapshot.encounter?.recovery,label+" save recovery");
  const button=page.locator("#dialogue-advance");
  if(await button.isVisible())await button.click({timeout:5000});
  await page.waitForTimeout(220);
 }
 throw Error(label+" timed out "+JSON.stringify(await state(page)));
}
async function walkRescued(page,target,ending=false){
 const origin=(await state(page)).stage.actors.shion,route=navigator.findPath(origin,target);
 assert(route,"missing rescued route");
 let from=origin;
 for(const end of route.points.slice(1)){
  const n=Math.max(1,Math.ceil(dist(from,end)/65));
  for(let i=1;i<=n;i++){
   const q={x:from.x+(end.x-from.x)*i/n,y:from.y+(end.y-from.y)*i/n};
   if(dist((await state(page)).stage.actors.shion,q)<=9)continue;
   await tap(page,q);
   await page.waitForFunction(({q,ending})=>{
    const p=window.TarotStage.getState().actors.shion;
    return Math.hypot(p.x-q.x,p.y-q.y)<=9||(ending&&!!document.getElementById("hoshi-demo-ending"));
   },{q,ending},{timeout:15000});
   if(await page.locator("#hoshi-demo-ending").count())return;
  }
  from=end;
 }
}
async function verifyBattleEnding(page){
 // Only record event names, not inject, accelerate or intercept the music.
 await page.evaluate(()=>{
  window.__qaAudioEvents=[];
  for(const name of ["hoshisuna-battle-start","hoshisuna-battle-stop","hoshisuna-victory-start","hoshisuna-victory-fade","hoshisuna-victory-stop","hoshisuna-field-return-cue"]){
   window.addEventListener("tarot-breaker:"+name,()=>window.__qaAudioEvents.push(name));
  }
 });
 await page.locator("#caritas-interaction-inspect").click();
 await advanceUntil(page,"intro and manifestation",s=>s.encounter?.story==="battle"&&!s.encounter.dialogueBusy&&!s.encounter.committing);
 await page.screenshot({path:"caritas-battle-ready.png"});
 const readings=[
  ["近づくことへの怖さを受け止める","その場に留まる","自分の怖さも打ち明ける"],
  ["途切れた声に耳を澄ます","一歩踏み込む","自分の怖さも打ち明ける"],
  ["踏みとどまる意志を信じる","一歩踏み込む","今してほしいことを尋ねる"]
 ];
 for(let i=0;i<readings.length;i++){
  await page.locator(".cb-read").click({timeout:20000});
  for(let j=0;j<3;j++){
   await page.locator(".cb-completion-card").nth(j).click({timeout:10000});
   await page.getByRole("button",{name:readings[i][j],exact:true}).click({timeout:10000});
  }
  await page.locator(".cb-completion-send").click({timeout:10000});
  const s=await advanceUntil(page,"reading "+(i+1),s=>s.encounter?.story==="battle"&&s.encounter.battle.turn===i+1&&!s.encounter.committing&&!s.encounter.dialogueBusy);
  console.log("READING PASS",JSON.stringify(s.encounter.battle));
 }
 const finisher=(await state(page)).encounter.battle;
 assert.equal(finisher.phase,"finisher");assert.equal(finisher.resonance,100);assert(finisher.dark<=25);
 await page.locator(".cb-skill").click({timeout:10000});
 const rescued=await advanceUntil(page,"finisher and rescue",s=>s.encounter?.done===true,240000);
 assert.equal(rescued.encounter.story,"complete");
 assert.equal(rescued.encounter.special.completed,true);
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 assert.deepEqual(saved.completedEvents,[...history,"hoshisuna_caritas_rescued"]);
 const cues=await page.evaluate(()=>window.__qaAudioEvents);
 assert(cues.includes("hoshisuna-battle-start"));
 assert(cues.includes("hoshisuna-victory-start"));
 assert(cues.includes("hoshisuna-field-return-cue"));
 assert(cues.indexOf("hoshisuna-battle-start")<cues.indexOf("hoshisuna-victory-start"));
 assert(cues.indexOf("hoshisuna-victory-start")<cues.indexOf("hoshisuna-field-return-cue"));
 console.log("RESCUE PASS",JSON.stringify({saved,cues}));
 await page.screenshot({path:"caritas-rescued.png"});
 // Update only the test-side path planner for the now-cleared body.
 api.setActive(false);
 // Leave the ending zone before entering it, just as a player would.
 await walkRescued(page,{x:1080,y:340});
 await walkRescued(page,{x:1025,y:207},true);
 const ending=page.locator("#hoshi-demo-ending");
 await ending.waitFor({state:"visible",timeout:20000});
 // Advance authored dialogue only. Let the complete ending timing run.
 const deadline=Date.now()+90000;
 while(Date.now()<deadline&&(await ending.getAttribute("data-phase"))!=="end"){
  const phase=await ending.getAttribute("data-phase");
  if(["line1","line2"].includes(phase)&&await ending.locator("#hde-dialogue-advance").isVisible())
   await ending.locator("#hde-dialogue-advance").click({timeout:5000});
  await page.waitForTimeout(220);
 }
 assert.equal(await ending.getAttribute("data-phase"),"end");
 assert.equal(await ending.locator(".hde-blessing").getAttribute("aria-hidden"),"false");
 assert.equal(await ending.locator(".hde-blessing").textContent(),"その選択に星の導きがあらんことを");
 assert.equal(await ending.locator(".hde-skip").isVisible(),false);
 assert(await ending.locator(".hde-title").isEnabled());
 const final=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 assert.deepEqual(final.checkpoint,{mapId:"hoshisuna",spawnId:"cave_approach"});
 assert.deepEqual(final.completedEvents,[...history,"hoshisuna_caritas_rescued","hoshisuna_demo_ending_reached"]);
 console.log("ENDING PASS",JSON.stringify(final));
 await page.screenshot({path:"caritas-ending.png"});
 // Observe every animation frame of the restored map, including the
 // scene-rendered phase before the encounter's scene-ready polling begins.
 await page.addInitScript(()=>{
  if(!location.pathname.endsWith("/hoshisuna-main.html")||location.search!=="?entry=continue")return;
  const frames=window.__qaCaritasRestoreFrames={rendered:0,ready:0,visible:[]};
  function sample(){
   const body=document.body,actor=document.querySelector(".hoshi-caritas");
   if(body&&actor){
    const phase=body.classList.contains("scene-ready")?"ready":body.classList.contains("scene-rendered")?"rendered":null;
    if(phase){
     frames[phase]++;
     const style=getComputedStyle(actor);
     if(style.display!=="none"&&style.visibility!=="hidden"&&Number(style.opacity)>0)
      frames.visible.push({phase,display:style.display,opacity:style.opacity});
    }
   }
   requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
 });
 await ending.locator(".hde-title").click();
 await page.waitForURL("**/index.html",{timeout:30000});
 await page.locator("#continue").click({timeout:60000});
 await page.waitForURL("**/hoshisuna-main.html?entry=continue",{waitUntil:"commit",timeout:60000});
 // Navigation commit can precede creation of document.body. Distinguish
 // not-yet-parsed DOM from an explicit scene-load-error; never swallow errors.
 await page.waitForFunction(()=>{
  const body=document.body;
  return !!body&&(body.classList.contains("scene-ready")||body.classList.contains("scene-load-error"));
 },null,{timeout:75000});
 const readiness=await page.evaluate(()=>({
  ready:document.body?.classList.contains("scene-ready")===true,
  loadError:document.body?.classList.contains("scene-load-error")===true,
  spawn:window.TarotHoshisunaEntry?.spawnId,
  rescued:window.TarotHoshisunaEntry?.rescued
 }));
 assert(readiness.ready&&!readiness.loadError,"Continue scene initialization failed "+JSON.stringify(readiness));
 assert.equal(readiness.spawn,"cave_approach");
 assert.equal(readiness.rescued,true);
 await page.waitForFunction(()=>window.CaritasEncounterDebug?.getState().done===true,null,{timeout:15000});
 await page.waitForTimeout(600);
 const resumed=await state(page);
 const endingApi=require(path.resolve("hoshisuna-demo-ending.js"));
 assert.equal(resumed.encounter.story,"complete");
 assert(dist(resumed.stage.actors.shion,endingApi.SPAWN.player)<.01,"restored Shion cave spawn");
 assert(collision.isWalkable(resumed.stage.actors.shiopon.x,resumed.stage.actors.shiopon.y),"restored companion walkable");
 assert(await page.locator(".hoshi-caritas").isHidden(),"rescued Caritas still visible");
 const frames=await page.evaluate(()=>window.__qaCaritasRestoreFrames);
 assert(frames?.rendered>0&&frames?.ready>0,"initial reveal observation missing "+JSON.stringify(frames));
 assert.deepEqual(frames.visible,[],"rescued Caritas flashed during Continue");
 console.log("ENDING CONTINUE FIRST FRAME PASS",JSON.stringify(frames));
 assert.equal(await page.locator("#hoshi-demo-ending").count(),0,"ending auto-triggered after Continue");
 assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),final);
 console.log("ENDING CONTINUE PASS",JSON.stringify(resumed));
 await page.screenshot({path:"caritas-ending-continue.png"});
 // Real southward exit from the outer zone, then a northbound re-entry.
 // Repeat-only skip must be visible and must suppress the blessing.
 await walkRescued(page,{x:1080,y:340});
 assert.equal(await ending.count(),0,"ending triggered while retreating");
 await walkRescued(page,{x:1025,y:207},true);
 await ending.waitFor({state:"visible",timeout:20000});
 await ending.locator(".hde-skip").waitFor({state:"visible",timeout:10000});
 await ending.locator(".hde-skip").click({timeout:5000});
 await page.waitForFunction(()=>document.getElementById("hoshi-demo-ending")?.dataset.phase==="end",null,{timeout:10000});
 assert(await ending.locator(".hde-blessing").isHidden(),"repeat skip must suppress blessing");
 assert.equal(await ending.locator(".hde-blessing").getAttribute("aria-hidden"),"true");
 assert(await ending.locator(".hde-title").isEnabled());
 assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),final);
 console.log("ENDING REPEAT SKIP PASS",JSON.stringify(final));
 await page.screenshot({path:"caritas-ending-repeat-skip.png"});
}

(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const mode of (full?["public-continue"]:["preview","public-continue"])){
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
    assert(await page.locator(".hoshi-caritas").isVisible(),"unrescued Caritas must remain visible");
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
    if(full)await verifyBattleEnding(page);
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
