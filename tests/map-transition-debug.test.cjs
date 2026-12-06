"use strict";
const test=require("node:test"), assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const West=require("../starroad-return-route.js"),East=require("../garden-east-passage.js");
const script=fs.readFileSync(path.join(__dirname,"../map-transition-debug.js"),"utf8");
test("exit geometry detects crossings at different speeds, bounds and direction",()=>{
 let count=0;
 for(const step of [0.001,0.1,1,7.75,15.5,40,80,120]){
  for(const [cross,x,ys,lo,hi,direction] of [[West.crossesWestExit,40,[453,454,454.001,480,506,507],454,506,-1],[East.crossesEastExit,1398,[739,740,740.001,800,844,845],740,844,1]]){
   for(const y of ys){
    const from={x:x-direction*step/2,y},to={x:x+direction*step/2,y};
    if(Math.min(from.x,to.x)<0||Math.max(from.x,to.x)>1448)continue;
    assert.equal(cross(from,to),y>=lo&&y<=hi);assert.equal(cross(to,from),false);count++;
   }
  }
 }
 assert.equal(count,84);
 assert.equal(West.crossesWestExit({x:60,y:430},{x:20,y:530}),true);
 assert.equal(East.crossesEastExit({x:1378,y:700},{x:1418,y:900}),true);
});
function simulate(hash,pathname,store){
 let panel,writes=0;
 const window={location:{hash,pathname},sessionStorage:{getItem:k=>store.get(k)||null,setItem(k,v){writes++;store.set(k,v)},removeItem:k=>store.delete(k)},performance:{now:()=>1000},document:{body:{appendChild:p=>{panel=p}},createElement:()=>({style:{},setAttribute(){}})}};
 vm.runInNewContext(script,{window});
 return {window,panel,writes};
}
test("diagnostics opt in by hash, survive same-build tab navigation, never enable another build",()=>{
 const store=new Map();
 const normal=simulate("","/sha/index.html",store);assert.equal(normal.window.TarotTransitionDebug,undefined);assert.equal(normal.panel,undefined);assert.equal(normal.writes,0);
 const enabled=simulate("#map-debug","/sha/index.html",store);assert.ok(enabled.panel);assert.equal(enabled.panel.style.pointerEvents,"none");assert.equal(enabled.writes,1);
 const next=simulate("","/sha/hoshisuna-main.html",store);assert.ok(next.window.TarotTransitionDebug);next.window.TarotTransitionDebug.sample("west",{x:41,y:480},{x:39,y:480,moving:true},.05,true,null,"follow=true");next.window.TarotTransitionDebug.report("west: handoff-in-flight");assert.match(next.panel.textContent,/handoff-in-flight/);
 assert.equal(simulate("","/other/index.html",store).panel,undefined);
 assert.equal(simulate("#map-debug-off","/sha/index.html",store).panel,undefined);
 assert.equal(simulate("","/sha/index.html",store).panel,undefined);
});
