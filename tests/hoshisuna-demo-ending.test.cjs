"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const E=require("../hoshisuna-demo-ending.js"),Core=require("../progress.js"),Resume=require("../progress-resume.js"),Title=require("../public-continue.js");
const Nav=require("../navigation.js"),MapCollision=require("../hoshisuna-caritas-collision.js");
const base=Nav.createCollision(require("../assets/events/hoshisuna/map/starroad-collision.json"));
const history=["alenon_prologue","landing_devil_memory","garden_shiopon_meet","garden_lumiere_gate","garden_star_gate_anomaly","garden_star_sand_route_known"];
const rescue="hoshisuna_caritas_rescued",ending="hoshisuna_demo_ending_reached";
const state=(rescued=true)=>({version:1,checkpoint:{mapId:"hoshisuna",spawnId:"west_entrance"},completedEvents:rescued?[...history,rescue]:[...history],companion:"joined_with_shion"});
function memory(initial){
  const m=new Map(initial?[[Core.STORAGE_KEY,JSON.stringify(initial)]]:[]);
  return {writes:0,getItem(k){return m.get(k)??null;},setItem(k,v){this.writes++;m.set(k,v);},removeItem(k){m.delete(k);}};
}
test("cave threshold and restored actor positions are on the unchanged Starroad map",()=>{
  const {player,companion}=E.SPAWN;
  assert(base.isWalkable(player.x,player.y));assert(base.isWalkable(companion.x,companion.y));
  assert(base.segmentClear(player,companion));assert(Math.hypot(player.x-companion.x,player.y-companion.y)>=44);
  assert(!MapCollision.inside(player.x,player.y));assert(!MapCollision.inside(companion.x,companion.y));
  const a={x:1020,y:228},b={x:1020,y:220};
  assert(base.segmentClear(a,b));assert(E.crossesMouth(a,b));
  for(const [x,y] of [[a,a],[b,a],[{x:975,y:228},{x:975,y:220}],[{x:1070,y:228},{x:1070,y:220}],[null,b]])assert(!E.crossesMouth(x,y));
});
test("ordinary approach fires once; restored cave approach requires actual exit and re-entry",()=>{
  const a={x:1020,y:228},b={x:1020,y:220};
  const first=E.createGate({x:108,y:488});
  assert(first.observe(a,b));assert(!first.observe(a,b));
  const continued=E.createGate(E.SPAWN.player);
  for(let i=0;i<10;i++)assert(!continued.observe(E.SPAWN.player,E.SPAWN.player));
  assert(!continued.observe(a,b));
  assert(!continued.observe({x:1034,y:307},{x:1037,y:315}));
  assert(continued.armed);assert(continued.observe(a,b));
});
function sequence(){
  const phases=[],jobs=new Map();let id=0,cues=0,elapsed=0;
  const seq=E.createSequence({schedule:(fn,ms)=>{jobs.set(++id,{fn,ms});return id;},cancel:key=>jobs.delete(key),render:(p,r,s)=>phases.push([p,r,s]),crackCue:()=>cues++});
  return {seq,phases,jobs,get cues(){return cues;},get elapsed(){return elapsed;},next(){const [k,v]=jobs.entries().next().value;jobs.delete(k);elapsed+=v.ms;v.fn();}};
}
test("first view follows exact durations, waits for two taps, cracks once and cannot skip",()=>{
  const h=sequence();assert(h.seq.start(false));assert(!h.seq.start(false));assert(!h.seq.skip());
  for(let i=0;i<5;i++){assert(!h.seq.tap());h.next();}
  assert.equal(h.elapsed,7200);assert.equal(h.seq.phase,"line1");assert.equal(h.jobs.size,0);
  assert(h.seq.tap());assert.equal(h.seq.phase,"line2");assert(h.seq.tap());assert.equal(h.seq.phase,"zoom");assert.equal(h.cues,1);h.next();assert.equal(h.seq.phase,"crack");
  assert(!h.seq.tap());assert(!h.seq.skip());h.next();h.next();h.next();
  assert.equal(h.elapsed,13100);assert.equal(h.seq.phase,"storyIntro");assert(!h.seq.tap());assert(!h.seq.skip());
  h.next();assert.equal(h.seq.phase,"story");assert.equal(h.elapsed,14600);
  h.next();assert.equal(h.seq.phase,"storyOut");assert.equal(h.elapsed,17600);
  h.next();assert.equal(h.seq.phase,"pause");assert.equal(h.elapsed,18600);
  h.next();assert.equal(h.seq.phase,"art");assert.equal(h.elapsed,19600);
  h.next();assert.equal(h.seq.phase,"blessing");assert.equal(h.elapsed,21400);
  h.next();assert.equal(h.seq.phase,"logo");assert.equal(h.elapsed,22900);
  h.next();assert.equal(h.seq.phase,"actions");assert.equal(h.elapsed,23900);
  h.next();assert.equal(h.seq.phase,"end");assert.equal(h.elapsed,24600);assert.equal(h.cues,1);
  assert.deepEqual(h.phases.map(x=>x[0]),["stop","dark","back","flip","hold","line1","line2","zoom","crack","linger","black","storyIntro","story","storyOut","pause","art","blessing","logo","actions","end"]);
  assert.equal(E.TIME.storyIntro,1500);assert.equal(E.TIME.story,3000);assert.equal(E.TIME.storyOut,1000);assert.equal(E.TIME.pause,1000);assert.equal(E.TIME.art,1800);assert.equal(E.TIME.blessing,1500);assert.equal(E.TIME.logo,1000);assert.equal(E.TIME.actions,700);assert.equal(E.TIME.guard,300);
});
test("repeat skip is opt-in, cancels all pending steps and cannot duplicate the cue",()=>{
  const h=sequence();assert(h.seq.start(true));h.next();assert(h.seq.skip());assert.equal(h.seq.phase,"guard");assert.equal(h.jobs.size,1);assert(!h.seq.tap());assert(!h.seq.skip());h.next();assert.equal(h.seq.phase,"end");
  assert.equal(h.jobs.size,0);assert.equal(h.cues,0);assert(!h.seq.tap());assert(!h.seq.skip());
  const h2=sequence();h2.seq.start(true);for(let i=0;i<5;i++)h2.next();h2.seq.tap();h2.seq.tap();assert(h2.seq.skip());assert.equal(h2.seq.phase,"guard");h2.next();assert.equal(h2.seq.phase,"end");assert.equal(h2.cues,1);assert.equal(h2.jobs.size,0);
});
test("ending checkpoint cannot be recorded before rescue, never alters existing history, is repeatable and resets only on New Game",()=>{
  const storage=memory(state(false)),p=Core.createProgress({storage});p.load();
  assert.throws(()=>p.recordDemoEnding(),/ending-prerequisite/);assert.equal(storage.writes,0);
  assert.equal(Core.validateRecord({...state(false),checkpoint:{mapId:"hoshisuna",spawnId:"cave_approach"}}).ok,false);
  assert(p.completeEvent(rescue,{mapId:"hoshisuna",spawnId:"west_entrance"}).persisted);
  const first=p.recordDemoEnding();assert(first.persisted);assert.equal(first.repeat,false);
  const saved=p.load();assert.deepEqual(saved.state.completedEvents,[...history,rescue,ending]);
  assert.equal(saved.state.companion,"joined_with_shion");assert.equal(saved.state.checkpoint.spawnId,"cave_approach");
  assert.equal(Title.assess(saved).url,"./hoshisuna-main.html?entry=continue");
  const writes=storage.writes;assert(p.recordDemoEnding().repeat);assert.equal(storage.writes,writes);
  p.commitArrival({sourceMapId:"hoshisuna",destinationMapId:"star_gate_garden",spawnId:"east_gate",reason:"hoshisuna_to_garden"});
  assert.throws(()=>p.recordDemoEnding(),/ending-prerequisite/);
  p.commitArrival({sourceMapId:"star_gate_garden",destinationMapId:"hoshisuna",spawnId:"west_entrance",reason:"garden_to_hoshisuna"});
  assert(p.recordDemoEnding().repeat);assert.equal(p.getCheckpoint().spawnId,"cave_approach");
  assert.deepEqual(p.load().state.completedEvents,[...history,rescue,ending]);p.resetGame("new");assert.deepEqual(p.load().state.completedEvents,[]);
});
test("public receiver resumes at cave, saves only settled rescued play and keeps west return authority",()=>{
  const localStorage=memory(state()),sessionStorage=memory(),location={search:"?entry=continue",replace(target){this.redirect=target;}};
  const h=vm.createContext({localStorage,sessionStorage,location,URLSearchParams,Date,console});
  const run=s=>vm.runInContext(s,h);
  run("window=globalThis; TarotRuntimeEntry={requireInternal:()=>({ok:true})};");
  for(const f of ["route-registry.js","progress.js","starroad-return-route.js","hoshisuna-public-entry.js"])run(fs.readFileSync(f,"utf8"));
  assert.equal(run("TarotHoshisunaEntry.recordEnding().ok"),false);
  run("TarotHoshisunaEntry.prepare();TarotHoshisunaEntry.settle(Object.fromEntries(TarotProgressCore.arrivalHandoff.READINESS_KEYS.map(k=>[k,true])))");
  assert.equal(run("TarotHoshisunaEntry.recordEnding().ok"),true);
  assert.equal(run("TarotHoshisunaEntry.recordEnding().repeat"),true);
  const again=vm.createContext({localStorage,sessionStorage,location,URLSearchParams,Date,console});
  vm.runInContext("window=globalThis; TarotRuntimeEntry={requireInternal:()=>({ok:true})};",again);
  for(const f of ["route-registry.js","progress.js","starroad-return-route.js","hoshisuna-public-entry.js"])vm.runInContext(fs.readFileSync(f,"utf8"),again);
  assert.equal(vm.runInContext("TarotHoshisunaEntry.prepare();TarotHoshisunaEntry.spawnId",again),"cave_approach");
  assert.equal(vm.runInContext("TarotHoshisunaEntry.rescued",again),true);
});
test("actual Chariot and card back are WebP and the runtime is scoped to rescued public movement",()=>{
  for(const f of ["assets/tarot/major/07-the-chariot.webp","assets/tarot/backs/tarot-card-back.webp"]){
    const b=fs.readFileSync(f);assert.equal(b.subarray(0,4).toString(),"RIFF");assert.equal(b.subarray(8,12).toString(),"WEBP");
  }
  const game=fs.readFileSync("hoshisuna-main-game.js","utf8"),ui=fs.readFileSync("hoshisuna-demo-ending.js","utf8"),html=fs.readFileSync("hoshisuna-main.html","utf8");
  assert.match(game,/demoEndingGate && next\.moving[\s\S]*caritas-departed[\s\S]*!sceneLockOwner[\s\S]*demoEndingGate\.observe\(from,next\)/);
  assert.match(game,/controls\.suspend\(\);[\s\S]*clearInput\("demo-ending"\)/);
  assert.match(game,/if \(leavingMap \|\| demoEndingActive\) return/);
  assert.match(ui,/target="_blank" rel="noopener noreferrer"/);assert.match(ui,/location\.replace\("\.\/index\.html"\)/);
  assert.match(html,/hoshisuna-demo-ending\.js/);
  assert.doesNotMatch(ui,/TarotAudio|TarotHoshisunaFieldAudio|\.pause\(\)/);
});

test("ending uses the canonical main shared dialogue controller and the Lumiere Gate site",()=>{
  const ui=fs.readFileSync("hoshisuna-demo-ending.js","utf8"),css=fs.readFileSync("hoshisuna-demo-ending.css","utf8"),html=fs.readFileSync("hoshisuna-main.html","utf8");
  assert.equal(E.SITE,"https://reverse-shion.github.io/lumiere-gate.html");
  assert.match(html,/shared-dialogue\.js/);assert.match(html,/shared-dialogue\.css/);
  assert.match(ui,/window\.TarotDialogueUI\.create\(\{mount:el/);
  assert.match(ui,/dialogue\.show\(\{speaker:"シオン",actor:"shion"/);
  assert.match(ui,/dialogue\.setAdvanceHandler\(\(\)=>sequence\.tap\(\)\)/);
  assert.match(ui,/else \{dialogue\.hide\(\);\}/);
  assert.doesNotMatch(css,/\.hde-(?:dialogue|speaker|line|next)\s*\{/);
  assert.doesNotMatch(ui,/class="hde-dialogue"/);
});
test("compass crack uses the supplied masked image, fixed placement and zoom before reveal",()=>{
  const ui=fs.readFileSync("hoshisuna-demo-ending.js","utf8"),css=fs.readFileSync("hoshisuna-demo-ending.css","utf8");
  const asset=fs.readFileSync("assets/events/hoshisuna/ending/chariot-compass-crack.webp");
  assert.equal(require("node:crypto").createHash("sha1").update("blob "+asset.length+"\0").update(asset).digest("hex"),"82ad97595699637ce5bea52e9ec25109d95d64bc");
  assert.match(ui,/load\(CRACK\)/);assert.match(ui,/class="hde-crack"><img/);assert.doesNotMatch(ui,/<svg class="hde-crack"/);
  assert.match(css,/left:38\.0859375%;top:52\.734375%;width:24\.4140625%/);
  assert.match(css,/transform-origin:50\.293% 60\.872%/);
  assert.match(css,/scale\(1\.4\)/);
  assert.match(css,/clip-path:circle\(0% at 50% 50%\);transition:clip-path \.6s linear/);
  assert.match(css,/clip-path:circle\(71% at 50% 50%\)/);
  assert.match(ui,/07-the-chariot\.webp/);
  assert.equal(E.TIME.zoom,600);assert.equal(E.TIME.crack,800);
});


test("registered tactical encounter preview allows only real rescue to record a page-memory ending",()=>{
  const checkpoints=require("../dev-checkpoints.js");
  const query="?dev=hoshisuna&battle=tactical&preview=encounter&camera=a02";
  const cp=checkpoints.resolve(query);
  assert.equal(cp.id,"hoshisuna-encounter-ending");assert.equal(cp.segment,"cave-demo-ending");
  assert.equal(cp.temporaryState.caritasRescued,false);
  for(const path of cp.requiredRuntime)assert(fs.existsSync(path),path);
  for(const q of ["","?from=garden","?entry=continue","?dev=hoshisuna","?dev=hoshisuna-encounter-ending","?dev=hoshisuna&battle=tactical&preview=manifestation",query+"&entry=continue",query+"&from=garden",query+"&editor=actors",query+"&preview=encounter",query+"&dev=hoshisuna"])
    assert.equal(checkpoints.resolve(q),null,q);
  let rescued=false;
  const record=E.createPreviewRecorder(()=>rescued);
  assert.deepEqual(record(),{ok:false});
  rescued=true;assert.deepEqual(record(),{ok:true,repeat:false});assert.deepEqual(record(),{ok:true,repeat:true});
  const fresh=E.createPreviewRecorder(()=>true);assert.deepEqual(fresh(),{ok:true,repeat:false});
});
test("encounter preview and public entry share the actual cave gate, overlay and lock but not save authority",()=>{
  const game=fs.readFileSync("hoshisuna-main-game.js","utf8"),ui=fs.readFileSync("hoshisuna-demo-ending.js","utf8"),html=fs.readFileSync("hoshisuna-main.html","utf8"),battle=fs.readFileSync("caritas-battle-event.js","utf8");
  assert.match(game,/const demoEndingPreview = hoshisunaIsolated && !window\.TarotHoshisunaEntry\?\.publicMode/);
  assert.match(game,/createPreviewRecorder\(\s*\(\)=>window\.CaritasEncounterDebug\?\.getState\?\.\(\)\.done === true/);
  assert.match(game,/record:\(\)=>demoEndingPreview \? previewEndingRecord\(\) : window\.TarotHoshisunaEntry\.recordEnding\(\)/);
  assert.match(game,/publicMode \|\| demoEndingPreview\) demoEndingGate = window\.TarotHoshisunaDemoEnding\.createGate\(spawnRef\)/);
  assert.match(battle,/done=true;story="complete";[\s\S]*classList\.add\("caritas-departed"\)/);
  assert.match(html,/if\(new URLSearchParams\(location.search\).get\("dev"\)==="hoshisuna"\)[\s\S]*document.write\('<script src="\.\/dev-checkpoints\.js/);
  assert.match(ui,/hoshisuna-encounter-ending"\) api\.preload\(\)/);
  assert.doesNotMatch(ui,/localStorage|sessionStorage|TarotProgressCore/);
});


test("repeat skip during pre-crack zoom cancels delayed sound and pending reveal",()=>{
  const jobs=new Map();let nextId=0,cues=0,cancelled=0,delay=0;
  const seq=E.createSequence({schedule:(fn,ms)=>{jobs.set(++nextId,fn);return nextId;},cancel:id=>jobs.delete(id),render:()=>{},crackCue:ms=>{cues++;delay=ms;return ()=>cancelled++;}});
  seq.start(true);for(let i=0;i<5;i++){const [id,fn]=jobs.entries().next().value;jobs.delete(id);fn();}
  seq.tap();seq.tap();assert.equal(seq.phase,"zoom");assert.equal(delay,600);assert.equal(cues,1);assert(seq.skip());
  assert.equal(seq.phase,"guard");assert.equal(jobs.size,1);assert.equal(cancelled,1);assert(!seq.skip());const [id,fn]=jobs.entries().next().value;jobs.delete(id);fn();assert.equal(seq.phase,"end");assert.equal(jobs.size,0);
});


// Owner superseded the key-visual ending: preserve the file, use the exact official logo and cracked Chariot.
test("ending retains official assets and separates story, card, logo and safe actions",()=>{
  const digest=path=>{const asset=fs.readFileSync(path);return require("node:crypto").createHash("sha1").update("blob "+asset.length+"\0").update(asset).digest("hex");};
  assert.equal(digest("assets/events/hoshisuna/ending/demo-keyvisual.webp"),"8593b3af41e24d590838a256fb86d3e20679f70f");
  assert.equal(digest("assets/ui/title/tarot-breaker-logo.webp"),"bee86a371dffee7f05aa29a96cd8e9074849a01f");
  const ui=fs.readFileSync("hoshisuna-demo-ending.js","utf8"),css=fs.readFileSync("hoshisuna-demo-ending.css","utf8");
  assert.match(ui,/load\(LOGO\)\.catch/);assert.match(ui,/Promise\.all\(\[load\(FRONT\),load\(BACK\),load\(CRACK\)\]\)/);
  assert.doesNotMatch(ui,/demo-keyvisual\.webp/);
  assert.match(ui,/class="hde-story" tabindex="-1">この先の物語は、<br>まだ開かれていない。/);
  assert.match(ui,/class="hde-ending-front"[^>]*FRONT/);assert.match(ui,/class="hde-ending-crack"[^>]*CRACK/);
  assert.match(ui,/class="hde-logo-image"[^>]*LOGO/);assert.match(ui,/class="hde-actions" inert/);
  assert.match(ui,/actions\.inert=!usable/);assert.match(ui,/title\.disabled=!usable/);assert.match(ui,/site\.removeAttribute\("href"\)/);
  assert.match(ui,/fallback\(logoImage/);assert.match(ui,/リュミエールの間へ/);
  assert.match(css,/grid-template-rows:var\(--hde-card-h\)/);assert.match(css,/--hde-card-max:min\(42\.5svh,/);assert.match(css,/--hde-card-base:min\(36\.4svh,/);assert.doesNotMatch(ui,/体験版はここまで/);assert.equal(E.BLESSING,"その選択に星の導きがあらんことを");
  assert.match(css,/\.hde-ending-front\{[^}]*brightness\(\.76\)/);
  const finalCrack=css.match(/\.hde-ending-crack\{([^}]*)\}/)[1];assert.match(finalCrack,/opacity:1;/);assert.doesNotMatch(finalCrack,/filter:|brightness\(/);const sceneCrack=css.match(/\.hde-crack\{([^}]*)\}/)[1];for(const property of ["left","top","width","aspect-ratio"]){const value=sceneCrack.match(new RegExp("(?:^|;)"+property+":([^;]+)"))[1];assert(finalCrack.includes(property+":"+value+";"),property);}
  assert.match(css,/min-height:44px/);assert.match(css,/env\(safe-area-inset-bottom\) \+ 24px/);
});
test("repeat skip from each newly introduced ending phase goes straight to usable end once",()=>{
  for(const phase of ["black","storyIntro","story","storyOut","pause","art","blessing","logo","actions"]){
    const h=sequence();h.seq.start(true);for(let i=0;i<5;i++)h.next();h.seq.tap();h.seq.tap();
    while(h.seq.phase!==phase)h.next();
    assert(h.seq.skip());assert.equal(h.seq.phase,"guard");assert.equal(h.phases.at(-1)[2],true);assert.equal(h.jobs.size,1);h.next();assert.equal(h.seq.phase,"end");assert.equal(h.jobs.size,0);assert.equal(h.cues,1);assert(!h.seq.skip());
  }
});

test("first story tap advances only after reveal and cancels the pending timer",()=>{
  const h=sequence();h.seq.start(false);for(let i=0;i<5;i++)h.next();h.seq.tap();h.seq.tap();
  while(h.seq.phase!=="storyIntro")h.next();
  assert(!h.seq.tap());h.next();assert.equal(h.seq.phase,"story");assert.equal(h.jobs.size,1);
  assert(h.seq.tap());assert.equal(h.seq.phase,"guard");assert.equal(h.phases.at(-1)[2],false);assert.equal(h.jobs.size,1);assert(!h.seq.tap());assert.equal([...h.jobs.values()][0].ms,300);
  while(h.seq.phase!=="end")h.next();
  assert.equal(h.jobs.size,0);assert.equal(h.cues,1);assert(!h.seq.skip());
});
test("ending-only fixture is strict and invokes the real runtime with page-memory receipt",async()=>{
  const cp=require("../dev-checkpoints.js"),q="?dev=hoshisuna-ending-only";
  const fixture=cp.resolve(q);assert.equal(fixture.id,"hoshisuna-ending-only");assert.equal(fixture.temporaryState.caritasRescued,true);
  for(const path of fixture.requiredRuntime)assert(fs.existsSync(path),path);
  for(const suffix of ["&entry=continue","&from=garden","&dev=hoshisuna-ending-only","&preview=encounter","&x=1"])assert.equal(cp.resolve(q+suffix),null);
  const html=fs.readFileSync("hoshisuna-ending-dev.html","utf8"),code=fs.readFileSync("hoshisuna-ending-dev.js","utf8");
  assert.doesNotMatch(html+code,/localStorage|sessionStorage|progress\.js|hoshisuna-main-game\.js|caritas-battle-event\.js/);
  assert.match(html,/hoshisuna-demo-ending\.js/);assert.match(html,/shared-dialogue\.js/);
  for(const search of [q,q+"&blessing=off",q+"&utm_source=chatgpt.com",q+"&blessing=off&utm_source=chatgpt.com",q+"&entry=continue",""]){
    const callbacks={},nodes={"ending-dev-status":{},"ending-dev-entry":{style:{}},"ending-dev-start":{disabled:true,addEventListener:(key,cb)=>callbacks[key]=cb}};
    let calls=0;
    const window={TarotDevCheckpoints:cp,TarotDialogueUI:{create(){}},TarotHoshisunaDemoEnding:{preload:async()=>true,createPreviewRecorder:E.createPreviewRecorder,start({record,lock,showBlessing}){calls++;assert.equal(showBlessing,!search.includes("blessing=off"));assert.deepEqual(record(),{ok:true,repeat:false});lock();return true;}}};
    vm.runInNewContext(code,{window,URLSearchParams,location:{pathname:"/hoshisuna-ending-dev.html",search},document:{getElementById:id=>nodes[id]}});
    // VM promises can settle after two host microtasks; wait for the full event-loop turn.
    await new Promise(setImmediate);
    if(cp.resolve(search)?.id==="hoshisuna-ending-only"){assert.equal(nodes["ending-dev-start"].disabled,false);callbacks.click();assert.equal(calls,1);assert(nodes["ending-dev-entry"].hidden);}
    else{assert.equal(nodes["ending-dev-start"].disabled,true);assert.equal(calls,0);}
  }
});


test("only approved isolated fixture comparison and tracking are accepted, with no mixed or duplicate entry",()=>{
  const cp=require("../dev-checkpoints.js"),q="?dev=hoshisuna-ending-only";
  for(const suffix of ["&blessing=on","&blessing=off","&utm_source=chatgpt.com","&blessing=off&utm_source=chatgpt.com"])assert.equal(cp.resolve(q+suffix).id,"hoshisuna-ending-only");
  for(const suffix of ["&blessing=wrong","&blessing=off&blessing=on","&utm_source=other","&utm_source=chatgpt.com&entry=continue","&x=1","&dev=hoshisuna-ending-only"])assert.equal(cp.resolve(q+suffix),null);
});
test("post-story taps land on complete guarded screen, repeat skips suppress blessing, and story never moves",()=>{
  for(const phase of ["story","storyOut","pause","art","blessing","logo","actions"]){const h=sequence();h.seq.start(false);for(let i=0;i<5;i++)h.next();h.seq.tap();h.seq.tap();while(h.seq.phase!==phase)h.next();assert(h.seq.tap());assert.equal(h.seq.phase,"guard");assert.equal(h.phases.at(-1)[2],false);assert(!h.seq.tap());assert(!h.seq.skip());assert.equal(h.jobs.size,1);assert.equal([...h.jobs.values()][0].ms,300);h.next();assert.equal(h.seq.phase,"end");assert.equal(h.jobs.size,0);}
  const css=fs.readFileSync("hoshisuna-demo-ending.css","utf8"),ui=fs.readFileSync("hoshisuna-demo-ending.js","utf8");
  assert.doesNotMatch(css,/--hde-arrange|hde-header/);assert.match(css,/\.hde-story\{[^}]*top:50%/);assert.match(ui,/blessing\.hidden=!showBlessing\|\|skipped/);assert.match(ui,/const usable=phase==="end"/);assert.match(css,/prefers-reduced-motion:reduce/);
});


test("final layout reserves compact centered rows, logo aspect and relative spacing without a crack brightness boost",()=>{
  const css=fs.readFileSync("hoshisuna-demo-ending.css","utf8");
  const rule=name=>css.match(new RegExp("\\."+name+"\\{([^}]*)\\}"))[1];
  const final=rule("hde-final"),card=rule("hde-ending-card"),logo=rule("hde-ending-logo"),blessing=rule("hde-blessing"),actions=rule("hde-actions");
  assert.match(final,/align-content:center/);assert.match(final,/overflow:hidden/);
  assert.match(final,/--hde-logo-pref:calc\(var\(--hde-column\)\*\.56\)/);
  assert.match(final,/--hde-logo-min:calc\(var\(--hde-column\)\*\.5\)/);
  assert.match(final,/--hde-logo-h:calc\(var\(--hde-logo-w\)\*\.375\)/);
  assert.match(final,/--hde-gaps:clamp\(27px,calc\(var\(--hde-room\) - var\(--hde-card-base\) - var\(--hde-logo-pref\)\*\.375\),64px\)/);
  assert.match(final,/grid-template-rows:var\(--hde-card-h\) calc\(var\(--hde-gaps\)\*\.15625\) 20px calc\(var\(--hde-gaps\)\*\.5\) var\(--hde-logo-h\) calc\(var\(--hde-gaps\)\*\.34375\) 92px/);
  assert.match(card,/aspect-ratio:2\/3/);assert.match(blessing,/grid-row:3/);assert.match(blessing,/white-space:nowrap/);
  assert.match(blessing,/font-size:min\(13px,calc\(var\(--hde-logo-w\)\/16\.5\)\)/);
  assert.match(logo,/grid-row:5/);assert.match(logo,/width:var\(--hde-logo-w\);height:var\(--hde-logo-h\)/);
  assert.match(actions,/grid-row:7/);assert.match(actions,/gap:4px/);
  assert.match(css,/@media\(orientation:landscape\) and \(max-height:500px\)\{[^}]*\}[^}]*--hde-column:min\(100vw,80svh\)/);
  assert.doesNotMatch(rule("hde-ending-crack"),/filter:|brightness\(/);
});
