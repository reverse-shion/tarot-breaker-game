const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {createCollision,createNavigator}=require('../navigation.js');
const {BOUNDS,inside,crossesBody,wrap}=require('../hoshisuna-caritas-collision.js');
const data=require('../assets/events/hoshisuna/map/starroad-collision.json');
const original=createCollision(data);
const collision=wrap(original);

test('the actual Starroad body is walkable in shared nav but excluded in preview',()=>{
  // A bare blockedAreas property is ignored by navigation.js: this guards the real integration.
  assert.equal(original.isWalkable(1013,253),true,'fixture must be on a walkable road');
  assert.equal(collision.isWalkable(1013,253),false,'cannot stand on Caritas');
  assert.equal(collision.isWalkable(1013,272),false,'body edge must also block');
  assert.deepEqual(BOUNDS,{left:934,right:1092,top:150,bottom:272});
});

test('Caritas blocks an actual path approaching from the south',()=>{
  const outside={x:1013,y:300};
  const onBody={x:1013,y:253};
  assert.equal(original.segmentClear(outside,onBody),true,'verify this route is otherwise walkable');
  assert.equal(collision.segmentClear(outside,onBody),false);
  assert.equal(collision.isWalkable(outside.x,outside.y),true);
  assert.equal(collision.segmentClear(outside,{x:1013,y:302}),true,'nearby clear road remains traversable');
});

test('footprint prevents tunneling across an NPC even with endpoints outside',()=>{
  assert.equal(crossesBody({x:900,y:253},{x:1110,y:253}),true);
  assert.equal(crossesBody({x:900,y:300},{x:1110,y:300}),false);
  assert.equal(crossesBody({x:934,y:150},{x:900,y:120}),true);
  assert.equal(inside(BOUNDS.left,BOUNDS.top),true);
});

test('tap destinations inside Caritas are projected outside the actual obstacle',()=>{
  const target=collision.nearestWalkable({x:1013,y:253});
  assert.ok(target,'there must be a safe nearby road target');
  assert.equal(collision.isWalkable(target.x,target.y),true);
  assert.equal(collision.segmentClear(target,{x:1013,y:253}),false);
  const navigation=createNavigator(collision,16);
  const path=navigation.findPath({x:1013,y:300},{x:1013,y:253});
  assert.ok(path,'navigation remains operational with NPC exclusion');
  assert.equal(collision.isWalkable(path.target.x,path.target.y),true);
});

test('guard rejects missing dependency rather than silently disabling collision',()=>{
  assert.throws(()=>wrap({}),/Missing shared collision/);
});

test('authored Caritas approach line spans the actual corridor and stops only northbound crossings',()=>{
 const {APPROACH_LINE:L,APPROACH_STAGE:P,crossesApproach:cross}=require('../hoshisuna-caritas-collision.js');
 assert.deepEqual(L,{y:360,left:1040,right:1145});
 assert.deepEqual(P,{x:1080,y:320});
 assert(collision.isWalkable(P.x,P.y));
 let walkable=0;
 for(let x=0;x<=1448;x+=.5){
   if(!original.isWalkable(x,L.y))continue;
   walkable++;assert(x>=L.left&&x<=L.right);
   assert(cross({x,y:365},{x,y:355}));
   assert(cross({x,y:360},{x,y:359.9}));
   assert(!cross({x,y:355},{x,y:365}));
   assert(!cross({x,y:360},{x,y:360}));
 }
 assert(walkable>150);
 assert(cross({x:1170,y:400},{x:1030,y:330}));
 assert(!cross({x:1000,y:370},{x:1000,y:350}));
 assert(!cross({x:1110,y:370},{x:1110,y:361}));
});
test('each nearby legal entrance point can walk to the stage mark without crossing the Caritas body',()=>{
 const {APPROACH_STAGE:P}=require('../hoshisuna-caritas-collision.js');
 for(let y=360;y<=368;y+=.5)for(let x=1040;x<=1146;x+=.5){
   if(!collision.isWalkable(x,y))continue;
   assert(collision.segmentClear({x,y},P),JSON.stringify({x,y}));
 }
 assert(collision.segmentClear(P,{x:1026,y:327}));
});
test('live movement gates before player position commit; normal event request is not polling',()=>{
 const fs=require('node:fs');
 const game=fs.readFileSync(path.join(__dirname,'../hoshisuna-main-game.js'),'utf8');
 const event=fs.readFileSync(path.join(__dirname,'../caritas-battle-event.js'),'utf8');
 assert.match(game,/hoshisunaIsolated && usesCaritasApproachLine && next\.moving &&\s*!window\.TarotHoshisunaEntry\?\.rescued &&\s*!document\.body\.classList\.contains\("caritas-departed"\) &&\s*window\.TarotHoshisunaCollision\.needsApproach\(from,next\)[\s\S]*?clearInput\("caritas-approach-line"\)[\s\S]*?TarotCaritasApproach\?\.request\(\);\s*return;\s*}\s*player\.x = next\.x/);
 assert.match(event,/function requestApproach\(\)[\s\S]*?armed=true;\s*if\(noticed\)offerAgain\(true\);else notice\(true\)/);
 assert.match(event,/if\(story!=="idle"\|\|done\|\|!sceneReady\(\)\|\|usesApproachLine\)return;/);
 assert.match(event,/function leave\(\)[\s\S]*?armed=false;busy=false;story="idle";unlock\(\)/);
});

test('defeat retry timer cannot reopen the choice after the player retreats away from the approach',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync(path.join(__dirname,'../caritas-battle-event.js'),'utf8');
 const match=source.match(/setTimeout\(\(\)=>\{\s*if\(story!=="idle"\|\|done\)return;\s*armed=true;[\s\S]*?\},1300\);/);
 assert.ok(match);
 for(const [y,expected] of [[360,1],[368,1],[369,0],[500,0]]){
   let offered=0;
   const ctx={story:"idle",done:false,armed:false,usesApproachLine:true,window:{TarotStage:{getState:()=>({actors:{shion:{x:1110,y}}})},TarotHoshisunaCollision:{APPROACH_LINE:{y:360}}},sceneReady:()=>true,distanceToCaritas:()=>90,REARM_RADIUS:145,offerAgain:()=>offered++,setTimeout:cb=>cb()};
   vm.runInNewContext(match[0],ctx);
   assert.equal(offered,expected);assert.equal(ctx.armed,true);
 }
});

test('normal and encounter preview use the same approach gate; manifestation and editor remain isolated',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const game=fs.readFileSync(path.join(__dirname,'../hoshisuna-main-game.js'),'utf8');
 const event=fs.readFileSync(path.join(__dirname,'../caritas-battle-event.js'),'utf8');
 const config=game.slice(game.indexOf('  const transformationReplay ='),game.indexOf('  const demoEndingPreview ='));
 const cfg=event.slice(event.indexOf('const previewMode='),event.indexOf('const C='));
 for(const [query,pub,expected] of [
   ['?from=garden',true,true],['?dev=hoshisuna',false,true],
   ['?dev=hoshisuna&battle=tactical&preview=encounter&camera=a02',false,true],
   ['?dev=hoshisuna&preview=encounter&editor=actors',false,false],
   ['?dev=hoshisuna&preview=manifestation',false,false]
 ]){
   const params=new URLSearchParams(query),publicEntry=pub?{publicMode:true}:undefined;
   assert.equal(vm.runInNewContext(config+';usesCaritasApproachLine',{params,hoshisunaIsolated:true,window:{TarotHoshisunaEntry:publicEntry}}),expected);
   assert.equal(vm.runInNewContext(cfg+';usesApproachLine',{params,publicEntry}),expected);
 }
 assert.match(game,/if\(encounterLinePreview\)spawnRef = \{x:1150,y:390\};/);
 const cp=require('../dev-checkpoints.js').resolve('?dev=hoshisuna&battle=tactical&preview=encounter&camera=a02');
 assert.match(cp.spawn,/1150,390/);
 assert(collision.isWalkable(1150,390));assert(collision.isWalkable(1094,390));
 assert(390>require('../hoshisuna-caritas-collision.js').APPROACH_LINE.y);
});
test('real tap paths from the encounter preview and after leaving hit the live movement gate on the left, middle and right',()=>{
 const {createControls}=require('../controls.js'),vm=require('node:vm'),fs=require('node:fs');
 const api=require('../hoshisuna-caritas-collision.js');
 const game=fs.readFileSync(path.join(__dirname,'../hoshisuna-main-game.js'),'utf8');
 const start=game.indexOf('    if (hoshisunaIsolated && usesCaritasApproachLine && next.moving &&');
 const end=game.indexOf('    player.x = next.x * scale.x;',start);
 assert(start>=0&&end>start);
 const gate='(function(){'+game.slice(start,end)+';return false;})()';
 for(const origin of [{x:1150,y:390},{x:1110,y:360}]){
  for(const target of [{x:1024,y:331},{x:1060,y:331},{x:1098,y:331}]){
   for(const dt of [.016,.033,.05]){
    const controls=createControls(collision,createNavigator(collision,16));
    assert(controls.tap(target,origin));
    let pos={...origin},requested=0;
    for(let i=0;i<300;i++){
     const next=controls.step(pos,dt,155);
     vm.runInNewContext(gate,{hoshisunaIsolated:true,usesCaritasApproachLine:true,from:pos,next,window:{TarotHoshisunaCollision:api,TarotCaritasApproach:{request(){requested++;}}},document:{body:{classList:{contains:()=>false}}},clearInput:reason=>controls.clearInput(reason),player:{},anim:0});
     if(requested)break;
     assert(next.y>=api.APPROACH_LINE.y,'unresolved encounter passed line');
     if(!next.moving)break;
     pos=next;
    }
    assert.equal(requested,1,JSON.stringify({origin,target,dt}));
    assert.equal(controls.state.cancelReason,'caritas-approach-line');
   }
  }
 }
});
test('actual encounter request and Leave handlers reoffer on a new approach without replaying the first notice',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const source=fs.readFileSync(path.join(__dirname,'../caritas-battle-event.js'),'utf8');
 const request=source.slice(source.indexOf('function requestApproach(){'),source.indexOf('window.TarotCaritasApproach='));
 const leave=source.slice(source.indexOf('function leave(){'),source.indexOf('function start(){',source.indexOf('function leave(){')));
 let calls=[];
 const ctx={usesApproachLine:true,prompt:{},root:{},story:'idle',done:false,busy:false,owned:false,armed:false,noticed:false,sceneReady:()=>true,notice(line){calls.push(['notice',line]);ctx.noticed=true;ctx.story='choice';ctx.owned=true;},offerAgain(line){calls.push(['offer',line]);ctx.story='choice';ctx.owned=true;},hidePrompt(){},unlock(){ctx.owned=false;}};
 vm.createContext(ctx);vm.runInContext(request+leave,ctx);
 assert.equal(vm.runInContext('requestApproach()',ctx),true);
 assert.equal(vm.runInContext('requestApproach()',ctx),false);
 vm.runInContext('leave()',ctx);assert.equal(ctx.story,'idle');assert.equal(ctx.armed,false);
 assert.equal(vm.runInContext('requestApproach()',ctx),true);
 assert.deepEqual(calls,[['notice',true],['offer',true]]);
});

test('fixed encounter pair is reachable from left and right with safe actual routes and no horizontal-only Shion stage',()=>{
 const api=require('../hoshisuna-caritas-collision.js'),gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 assert.deepEqual(api.APPROACH_COMPANION,{x:1026,y:327});
 assert(api.APPROACH_STAGE.y<api.APPROACH_LINE.y);
 assert(gap(api.APPROACH_STAGE,api.APPROACH_COMPANION)>=44);
 let cases=0;
 for(const shion of [{x:1048,y:360},{x:1065,y:362},{x:1090,y:365},{x:1110,y:360},{x:1134,y:360},api.APPROACH_STAGE]){
  for(const fox of [{x:1094,y:390},{x:1100,y:410},{x:1150,y:390},{x:1080,y:350},{x:1035,y:340},{x:1050,y:350},{x:1120,y:355},api.APPROACH_COMPANION]){
   if(!collision.isWalkable(shion.x,shion.y)||!collision.isWalkable(fox.x,fox.y)||gap(shion,fox)<20)continue;
   const legs=api.planApproach(collision,createNavigator,shion,fox);
   assert(legs,JSON.stringify({shion,fox}));
   const pos={shion,shiopon:fox};
   for(const leg of legs){
    const other=pos[leg.actor==="shion"?"shiopon":"shion"];
    assert.deepEqual(other,leg.other);
    for(const point of leg.points){
     assert(api.approachClear(collision,pos[leg.actor],point,other,leg.minGap));
     pos[leg.actor]=point;
    }
   }
   assert.deepEqual(pos.shion,api.APPROACH_STAGE);assert.deepEqual(pos.shiopon,api.APPROACH_COMPANION);cases++;
  }
 }
 assert.equal(cases,42);
});
test('leaving from the fixed stage permits south retreat but blocks proceeding north without another offer',()=>{
 const api=require('../hoshisuna-caritas-collision.js'),p=api.APPROACH_STAGE;
 assert(api.needsApproach(p,{x:p.x-1,y:p.y-2}));
 assert(!api.needsApproach(p,{x:p.x,y:p.y+5}));
 assert(!api.needsApproach(p,p));
 assert(api.needsApproach({x:1048,y:365},{x:1048,y:359}));
});
test('line entry awaits both actor walks before showing existing dialogue, without a second regroup',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync(path.join(__dirname,'../caritas-battle-event.js'),'utf8');
 const fn=source.slice(source.indexOf('function beginRegroup('),source.indexOf('function notice(',source.indexOf('function beginRegroup(')));
 let complete,shown=0,legacy=0;
 const ctx={story:"idle",armed:true,busy:false,owned:false,done:false,pendingRegroupNext:null,lock(){ctx.owned=true;},unlock(){ctx.owned=false;},faceCaritas(){},suspended:()=>false,console,window:{TarotHoshisunaManifestation:{prepareApproach:()=>new Promise(resolve=>{complete=resolve;}),regroup(){legacy++;return {completed:true};}}},next(){shown++;}};
 vm.createContext(ctx);vm.runInContext(fn+';beginRegroup(next,true)',ctx);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(shown,0);assert.equal(ctx.owned,true);assert.equal(legacy,0);
 complete({completed:true,staged:true});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(shown,1);assert.equal(legacy,0);
});
