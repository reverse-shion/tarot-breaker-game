const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function memory() {
  const data = new Map();
  return {getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,String(value)), removeItem:key=>data.delete(key)};
}
function page(search, localStorage=memory(), sessionStorage=memory()) {
  const location = {search,replace(target){this.redirect=target;}};
  const ctx = vm.createContext({localStorage,sessionStorage,location,URLSearchParams});
  function run(source){return vm.runInContext(source,ctx);}
  function load(file){run(fs.readFileSync(path.join(__dirname,"..",file),"utf8"));}
  run("window=globalThis");
  // Use the actual receiver dependencies. Continue and the sender live on separate pages.
  const html = fs.readFileSync(path.join(__dirname, "..", "hoshisuna-main.html"), "utf8");
  const scripts = Array.from(html.matchAll(/<script src="\.\/([^"?]+)(?:\?[^"]*)?"/g), match => match[1]);
  const receiver = scripts.indexOf("hoshisuna-public-entry.js");
  assert.ok(receiver >= 0);
  for (const file of scripts.slice(0, receiver)) {
    if (file !== "runtime-entry.js") load(file); // The internal-navigation guard is supplied below.
  }
  assert.equal(run("typeof TarotProgressResume"), "undefined");
  assert.equal(run("typeof TarotPublicContinue"), "undefined");
  run(`const p=TarotProgressCore.createProgress();
    const edge={sourceMapId:"star_gate_garden",destinationMapId:"hoshisuna",spawnId:"west_entrance",reason:"garden_to_hoshisuna"};
    const readiness=Object.fromEntries(TarotProgressCore.arrivalHandoff.READINESS_KEYS.map(key=>[key,true]));
    const garden={version:1,checkpoint:{mapId:"star_gate_garden",spawnId:"south_gate"},companion:"joined_with_shion",
      completedEvents:["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"]};
    const TarotRuntimeEntry={requireInternal:()=>({ok:true})};window.TarotRuntimeEntry=TarotRuntimeEntry;`);
  load("hoshisuna-public-entry.js");
  return {run,localStorage,sessionStorage,location};
}
test("garden arrival remains durable until the initialized star road has actually settled",()=>{
  const browser=page("?from=garden");
  const {run}=browser;
  run("localStorage.setItem(TarotProgressCore.STORAGE_KEY, JSON.stringify(garden))");
  const sender = require("../progress-resume.js").createHandoffStore({
    storage:browser.sessionStorage, now:Date.now, createToken:()=>"journey",
  });
  const request = JSON.parse(run("JSON.stringify({edge,state:garden})"));
  assert.equal(sender.issue(request).ok, true);
  run("TarotHoshisunaEntry.prepare()");
  assert.throws(()=>run("TarotHoshisunaEntry.settle({...readiness,companionPlaced:false})"));
  assert.equal(run("p.load().state.checkpoint.mapId"),"star_gate_garden");
  run("TarotHoshisunaEntry.settle(readiness)");
  const title = require("../public-continue.js");
  assert.equal(title.assess(JSON.parse(run("JSON.stringify(p.load())"))).url,"./hoshisuna-main.html?entry=continue");
  const again=page("?entry=continue",browser.localStorage,browser.sessionStorage);
  again.run("TarotHoshisunaEntry.prepare();TarotHoshisunaEntry.settle(readiness)");
  assert.equal(again.run("TarotHoshisunaEntry.rescued"),false);
  assert.equal(again.run("TarotHoshisunaEntry.saveRescue()"),true);
  const after=page("?entry=continue",browser.localStorage,browser.sessionStorage);
  after.run("TarotHoshisunaEntry.prepare();TarotHoshisunaEntry.settle(readiness)");
  assert.equal(after.run("TarotHoshisunaEntry.rescued"),true);
  after.run('p.resetGame("title-new-game")');
  assert.equal(after.run("p.load().state.completedEvents.length"),0);
  assert.equal(after.run("TarotHoshisunaEntry.saveRescue()"),false);
});
test("no route receipt, failing boot, or stale Continue can overwrite the previous save",()=>{
  const {run}=page("?from=garden");
  run("localStorage.setItem(TarotProgressCore.STORAGE_KEY,JSON.stringify(garden))");
  assert.throws(()=>run("TarotHoshisunaEntry.prepare()"));
  assert.equal(run("p.load().state.checkpoint.mapId"),"star_gate_garden");
  assert.equal(run("TarotHoshisunaEntry.saveRescue()"),false);
  const fresh=page("?entry=continue");
  fresh.run("localStorage.setItem(TarotProgressCore.STORAGE_KEY,JSON.stringify(garden))");
  assert.throws(()=>fresh.run("TarotHoshisunaEntry.prepare()"));
  assert.equal(page("?from=garden&preview=encounter").location.redirect,"./index.html");
});

// Real one-shot entry and cross-document handoff, with a cold session as on a new tab.
function publicPage(search, localStorage, sessionStorage, admitted, navType="navigate") {
  const pathname="/game/hoshisuna-main.html";
  const location={search,pathname,href:"https://example.test"+pathname+search,replace(target){this.redirect=target;}};
  const Entry=require("../runtime-entry.js");
  if(admitted) assert(Entry.issue(location.href,{storage:sessionStorage,base:location.href,now:Date.now}).ok);
  const ctx=vm.createContext({localStorage,sessionStorage,location,URLSearchParams,URL,crypto:{randomUUID:()=>"return-token"},performance:{getEntriesByType:()=>[{type:navType}]}});
  const run=source=>vm.runInContext(source,ctx);
  run("window=globalThis");
  for(const file of ["route-registry.js","progress.js","runtime-entry.js","starroad-return-route.js","hoshisuna-public-entry.js"])run(fs.readFileSync(path.join(__dirname,"..",file),"utf8"));
  return {run,location};
}
const Core=require("../progress.js"), Adapter=require("../garden-public-continue.js");
const history=["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"];
function storedStarroad(rescued, ending=false){
  const local=memory();
  local.setItem(Core.STORAGE_KEY,JSON.stringify({version:1,checkpoint:{mapId:"hoshisuna",spawnId:ending?"cave_approach":"west_entrance"},companion:"joined_with_shion",completedEvents:[...history,...(rescued?["hoshisuna_caritas_rescued"]:[]),...(ending?["hoshisuna_demo_ending_reached"]:[])]}));
  return local;
}
for(const query of ["?from=garden","?entry=continue"]) for(const ending of [false,true])test("public reload returns to title without altering the save: "+query+" ending="+ending,()=>{
  const local=storedStarroad(ending,ending),session=memory(),before=local.getItem(Core.STORAGE_KEY);
  const p=publicPage(query,local,session,false,"reload");
  assert.equal(p.location.redirect,"./index.html");
  assert.equal(p.run("typeof TarotHoshisunaEntry"),"undefined");
  assert.equal(local.getItem(Core.STORAGE_KEY),before);
});
for(const [rescued,ending] of [[false,false],[true,false],[true,true]])test("cold-tab Continue can issue a Garden return and commit only after readiness: "+rescued+"/"+ending,()=>{
  const local=storedStarroad(rescued,ending),session=memory(),before=local.getItem(Core.STORAGE_KEY);
  const p=publicPage("?entry=continue",local,session,true);
  p.run("TarotHoshisunaEntry.prepare();TarotHoshisunaEntry.settle(Object.fromEntries(TarotProgressCore.arrivalHandoff.READINESS_KEYS.map(k=>[k,true])))");
  assert.equal(p.run("TarotHoshisunaEntry.departToGarden()"),true);
  assert.equal(local.getItem(Core.STORAGE_KEY),before);
  const Entry=require("../runtime-entry.js");
  assert(Entry.consume({storage:session,pathname:"/game/index.html",search:"?from=hoshisuna",now:Date.now}).ok);
  const options={storage:local,sessionStorage:session,search:"?from=hoshisuna"};
  const received=Adapter.receive(options);assert(received.ok,received.reason);
  const journey={set(key,value){const j=JSON.parse(session.getItem("tarot-breaker:map-journey-v1")||"{}");j[key]=value;session.setItem("tarot-breaker:map-journey-v1",JSON.stringify(j));}};
  assert(Adapter.projectJourney(received,{journey,storage:session}).ok);
  const fresh=Adapter.revalidate(received,options);assert(fresh.ok,fresh.reason);
  const readiness=Object.fromEntries(Core.arrivalHandoff.READINESS_KEYS.map(k=>[k,true]));
  assert.equal(Adapter.settleReturn(fresh,{sessionStorage:session,readiness:{...readiness,historyRestored:false}}).ok,false);
  assert.equal(local.getItem(Core.STORAGE_KEY),before);
  assert(Adapter.settleReturn(fresh,{sessionStorage:session,readiness}).ok);
  const saved=Core.createProgress({storage:local}).load();
  assert.deepEqual(saved.state.checkpoint,{mapId:"star_gate_garden",spawnId:"east_gate"});
  assert.deepEqual(saved.state.completedEvents,JSON.parse(before).completedEvents);
});
