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
 assert.deepEqual(P,{x:1110,y:360});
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
 assert(collision.segmentClear(P,{x:1058,y:368}));
});
test('live movement gates before player position commit; normal event request is not polling',()=>{
 const fs=require('node:fs');
 const game=fs.readFileSync(path.join(__dirname,'../hoshisuna-main-game.js'),'utf8');
 const event=fs.readFileSync(path.join(__dirname,'../caritas-battle-event.js'),'utf8');
 assert.match(game,/hoshisunaIsolated && !transformationReplay && next\.moving &&\s*!window\.TarotHoshisunaEntry\?\.rescued &&\s*!document\.body\.classList\.contains\("caritas-departed"\) &&\s*window\.TarotHoshisunaCollision\.crossesApproach\(from,next\)[\s\S]*?clearInput\("caritas-approach-line"\)[\s\S]*?TarotCaritasApproach\?\.request\(\);\s*return;\s*}\s*player\.x = next\.x/);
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
