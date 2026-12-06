"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const Core=require("../progress.js");
const Resume=require("../progress-resume.js");
const Controller=require("../public-continue.js");
const Adapter=require("../garden-public-continue.js");
const Garden=require("../garden-resume.js");
const Return=require("../starroad-return-route.js");
const East=require("../garden-east-passage.js");
const Nav=require("../navigation.js");
const road=Nav.createCollision(require("../assets/events/hoshisuna/map/starroad-collision.json"));
const garden=Nav.createCollision(require("../assets/maps/star-country-gate-garden-collision.json"));
const history=["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"];
const rescued="hoshisuna_caritas_rescued";
const make=(completed=true)=>({version:1,checkpoint:{mapId:"hoshisuna",spawnId:"west_entrance"},completedEvents:completed?[...history,rescued]:[...history],companion:"joined_with_shion"});
function memory(raw){
  const m=new Map(raw?[[Core.STORAGE_KEY,JSON.stringify(raw)]]:[]);
  return {writes:0,getItem(k){return m.get(k)??null;},setItem(k,v){this.writes++;m.set(k,v);},removeItem(k){m.delete(k);}};
}
const readiness=Object.fromEntries(Resume.READINESS_KEYS.map(key=>[key,true]));
function setup(completed=true){
  const state=make(completed),storage=memory(state),sessionStorage=memory(),now=()=>1000,createToken=()=>"return-1";
  const options={storage,sessionStorage,search:"?from=hoshisuna",now,createToken};
  return {state,storage,sessionStorage,options,issue:()=>Return.issueReturn(Resume,sessionStorage,state,createToken,now)};
}
test("only the walkable Starroad west path crosses the return line, never the arrival or opposite direction",()=>{
  const a={x:77,y:488},b={x:55,y:488};
  assert(road.segmentClear(a,b));
  assert.equal(Return.crossesWestExit(a,b),true);
  for(const [from,to] of [[b,a],[a,a],[{x:108,y:488},a],[{x:77,y:453},{x:55,y:453}],[{x:77,y:507},{x:55,y:507}],[null,b]])
    assert.equal(Return.crossesWestExit(from,to),false);
  const {player,companion,direction}=Garden.EAST_SPAWN;
  assert.equal(direction,"left");
  assert(garden.segmentClear(player,companion));
  assert(garden.segmentClear(player,{x:1406,y:800}));
  assert(player.x< East.B_LINE.a.x && companion.x< East.B_LINE.a.x);
  assert.equal(East.crossesEastExit(player,player),false);
  assert.equal(East.crossesEastExit(player,{x:1406,y:800}),true);
});
for(const completed of [false,true]) test("Garden return preserves durable history and Continue, rescued="+completed,()=>{
  const h=setup(completed);assert(h.issue().ok);
  const before=h.storage.getItem(Core.STORAGE_KEY);
  const s=Adapter.receive(h.options);
  assert(s.ok);assert.equal(s.context.spawnId,"east_gate");assert.deepEqual(s.spawn,Garden.EAST_SPAWN.player);
  assert.equal(h.storage.getItem(Core.STORAGE_KEY),before);
  const fresh=Adapter.revalidate(s,h.options);assert(fresh.ok);
  assert.equal(Adapter.settleReturn(fresh,{...h.options,readiness:{...readiness,historyRestored:false}}).ok,false);
  assert.equal(h.storage.writes,0);
  assert(Adapter.settleReturn(fresh,{...h.options,readiness}).ok);
  const p=Core.createProgress({storage:h.storage});const saved=p.load();
  assert.deepEqual(saved.state.checkpoint,{mapId:"star_gate_garden",spawnId:"east_gate"});
  assert.deepEqual(saved.state.completedEvents,h.state.completedEvents);
  assert.equal(saved.state.companion,"joined_with_shion");
  assert.equal(Controller.assess(saved).url,"./index.html?entry=continue");
  const continued=Adapter.receive({...h.options,search:"?entry=continue"});
  assert(continued.ok);assert.deepEqual(continued.spawn,Garden.EAST_SPAWN.player);
  const store=Resume.createHandoffStore({storage:h.sessionStorage,now:h.options.now,createToken:()=>"again"});
  const forward={sourceMapId:"star_gate_garden",destinationMapId:"hoshisuna",spawnId:"west_entrance",reason:"garden_to_hoshisuna"};
  assert(store.issue({edge:forward,state:saved.state}).ok);
  const input={token:"again",destinationMapId:"hoshisuna",spawnId:"west_entrance"};
  assert(store.claim({...input,state:saved.state}).ok);
  assert(store.commit({...input,progress:p,readiness}).ok);
  assert.equal(p.load().state.completedEvents.includes(rescued),completed);
  assert.deepEqual(p.getCheckpoint(),{mapId:"hoshisuna",spawnId:"west_entrance"});
});
test("no receipt, invalid prerequisites, stale save and wrong URL never commit a Garden return",()=>{
  const h=setup();assert.equal(Adapter.receive(h.options).ok,false);assert.equal(h.storage.writes,0);
  assert(h.issue().ok);const s=Adapter.receive(h.options);assert(s.ok);
  assert.equal(Adapter.receive({...h.options,search:"?from=hoshisuna&dev=hoshisuna"}).ok,false);
  const invalid={...h.state,checkpoint:{mapId:"star_gate_garden",spawnId:"east_gate"},completedEvents:history.filter(x=>x!=="garden_star_sand_route_known")};
  assert.equal(Core.validateRecord(invalid).ok,false);
  const p=Core.createProgress({storage:h.storage});p.load();p.resetGame("test-new-game");
  const bytes=h.storage.getItem(Core.STORAGE_KEY);
  assert.equal(Adapter.revalidate(s,h.options).ok,false);
  assert.equal(Adapter.settleReturn(s,{...h.options,readiness}).ok,false);
  assert.equal(h.storage.getItem(Core.STORAGE_KEY),bytes);
});
test("runtime uses westbound footpoints, locked-state checks and settled Garden arrival",()=>{
  const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
  const source=read("hoshisuna-main-game.js"),entry=read("hoshisuna-public-entry.js"),dest=read("game.js"),html=read("index.html");
  assert.match(source,/next\.moving &&\s*window\.TarotStarroadReturn\?\.crossesWestExit\(from,next\)/);
  assert.match(source,/!sceneLockOwner && !outsideInteraction && !controls\.state\.suspended/);
  assert.match(entry,/if\(!settled\) return false/);
  assert.match(entry,/navigate\("\.\/index\.html\?from=hoshisuna"\)/);
  assert.match(html,/fromStarroad[\s\S]*requireInternal/);
  assert.match(dest,/scene-rendered[\s\S]*settleReturn\(/);
});

test("reported west-edge tap reaches the new exit before controls report arrived",()=>{
  const {createControls}=require("../controls.js");
  const start=East.STARROAD_SPAWN.player, target={x:44.5,y:482.8};
  assert.deepEqual(Return.WEST_LINE,{x:65,minY:454,maxY:506});
  assert.deepEqual(start,{x:108,y:488});
  assert(road.segmentClear(start,target));
  assert(road.isWalkable(65,482.8));
  for(const dt of [0.016,0.033,0.05]){
    const controls=createControls(road,Nav.createNavigator(road,16));
    assert(controls.tap(target,start));
    let pos={...start},crossed=false;
    for(let i=0;i<200;i++){
      const next=controls.step(pos,dt,155);
      if(next.moving&&Return.crossesWestExit(pos,next)) {crossed=true;break;}
      if(!next.moving)break;
      pos=next;
    }
    assert(crossed,"tap must request return before arrival cancellation at dt="+dt);
  }
});
test("new west line does not trigger on idle, inward movement, companion position or interior taps",()=>{
  const {createControls}=require("../controls.js");
  const {player,companion}=East.STARROAD_SPAWN;
  assert(player.x>Return.WEST_LINE.x);
  assert.equal(Return.crossesWestExit(player,player),false);
  assert.equal(Return.crossesWestExit(companion,player),false);
  assert.equal(Return.crossesWestExit({x:64,y:488},{x:63,y:488}),false);
  assert.equal(Return.crossesWestExit({x:64,y:488},{x:66,y:488}),false);
  const controls=createControls(road,Nav.createNavigator(road,16));
  assert(controls.tap({x:78,y:488},player));
  let pos={...player};
  for(let i=0;i<200;i++){
    const next=controls.step(pos,0.05,155);
    assert.equal(Return.crossesWestExit(pos,next),false);
    if(!next.moving)break;
    pos=next;
  }
});
