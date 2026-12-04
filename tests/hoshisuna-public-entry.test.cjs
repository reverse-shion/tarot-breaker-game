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
  for(const module of ["route-registry.js","progress.js","progress-resume.js","public-continue.js"])load(module);
  run(`const p=TarotProgressCore.createProgress();
    const edge={sourceMapId:"star_gate_garden",destinationMapId:"hoshisuna",spawnId:"west_entrance",reason:"garden_to_hoshisuna"};
    const readiness=Object.fromEntries(TarotProgressResume.READINESS_KEYS.map(key=>[key,true]));
    const garden={version:1,checkpoint:{mapId:"star_gate_garden",spawnId:"south_gate"},companion:"joined_with_shion",
      completedEvents:["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"]};
    const TarotRuntimeEntry={requireInternal:()=>({ok:true})};window.TarotRuntimeEntry=TarotRuntimeEntry;`);
  load("hoshisuna-public-entry.js");
  return {run,localStorage,sessionStorage,location};
}
test("garden arrival remains durable until the initialized star road has actually settled",()=>{
  const browser=page("?from=garden");
  const {run}=browser;
  run(`localStorage.setItem(TarotProgressCore.STORAGE_KEY,JSON.stringify(garden));
    TarotProgressResume.createHandoffStore({storage:sessionStorage,now:Date.now,createToken:()=>"journey"}).issue({edge,state:garden});
    TarotHoshisunaEntry.prepare();`);
  assert.throws(()=>run("TarotHoshisunaEntry.settle({...readiness,companionPlaced:false})"));
  assert.equal(run("p.load().state.checkpoint.mapId"),"star_gate_garden");
  run("TarotHoshisunaEntry.settle(readiness)");
  assert.equal(run("TarotPublicContinue.assess(p.load()).url"),"./hoshisuna-main.html?entry=continue");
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
