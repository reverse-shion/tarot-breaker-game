const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const original=fs.readFileSync(path.join(__dirname,'../game.js'),'utf8');
const variant=fs.readFileSync(path.join(__dirname,'../hoshisuna-main-game.js'),'utf8');
const scene=fs.readFileSync(path.join(__dirname,'../hoshisuna-main.html'),'utf8');
function fn(text,name,next){const a=text.indexOf('  function '+name+'(');const b=text.indexOf('  function '+next+'(',a+5);assert.ok(a>=0&&b>a,name+' section not found');return text.slice(a,b);}
for(const [name,next] of [
 ['shioponFollowTarget','moveShioponFollowStep'],
 ['moveShioponFollowStep','planShioponFollowRoute'],
 ['planShioponFollowRoute','updateShioponFollow'],
 ['updateShioponFollow','startShioponRace'],
 ['updateCamera','drawSpritePass'],
 ['drawActor','drawGroundShadowAt'],
 ['pointerInfo','syncStick'],
 ['syncStick','placeShioponBesidePlayer'],
 ['startShioponFollow','stopShioponFollow']
]){
 test('main exact function: '+name,()=>assert.equal(fn(variant,name,next),fn(original,name,next)));
}
test('isolated entry uses Garden actors, sky, clouds, Starroad and the same Garden waterfall animation',()=>{
 assert.match(scene,/hoshisuna-main-game\.js/);
 assert.match(scene,/data-collision-url="\.\/assets\/events\/hoshisuna\/map\/starroad-collision\.json"/);
 assert.match(scene,/hoshisuna-scene-adapter\.js/);
 assert.match(scene,/star-country-world-clouds\.webp/);
 assert.match(scene,/starroad\.webp/);
 assert.doesNotMatch(scene,/story-event-guard\.js|public-continue-title\.js|single-map-occlusion\.js/);
});
test('Hoshisuna entry is isolated and no title save-reset',()=>{
 assert.match(variant,/collision = hoshisunaIsolated/);
 assert.match(variant,/if \(hoshisunaIsolated\) \{\s*player\.dir = "right"/);
 assert.match(variant,/if \(!hoshisunaIsolated && window\.TarotDialogue\?\.getState\(\)\.joined\)/);
 assert.match(variant,/!hoshisunaIsolated && !stage3Dev && enteringGardenRuntime/);
});
test('Caritas collision is applied to active shared collision before navigation and controls',()=>{
 assert.match(variant,/collision = hoshisunaIsolated\s*\? window\.TarotHoshisunaCollision\.wrap\(baseCollision\)/);
 assert.match(variant,/navigation = createNavigator\(collision, 16\)/);
 assert.match(variant,/controls = createControls\(playerCollision, navigation\)/);
 assert.match(scene,/hoshisuna-caritas-collision\.js/);
 assert.ok(scene.indexOf('hoshisuna-caritas-collision.js')<scene.indexOf('hoshisuna-main-game.js'));
 assert.match(scene,/data-world-x="950\.5"/);
 assert.match(scene,/data-world-y="166\.6"/);
});

test('main actor draw order retained; Garden-only Lumiere suppressed',()=>{const originalActors=fn(original,'drawActors','drawCollisionDebug');const starroadActors=fn(variant,'drawActors','drawCollisionDebug');assert.match(starroadActors,/shiopon\.following && a\.actor === shiopon \? player\.y - 0\.01/);assert.match(originalActors,/shiopon\.following && a\.actor === shiopon \? player\.y - 0\.01/);assert.match(starroadActors,/!hoshisunaIsolated && \(!stage3Runtime \|\| aftermathLumiereEnabled\)/);});

test('Shiopon to Shioriel manifestation has no dedicated sound or audio lifecycle hooks',()=>{
 assert.equal(fs.existsSync(path.join(__dirname,'../caritas-manifestation-audio.js')),false);
 assert.doesNotMatch(scene,/caritas-manifestation-audio\.js/);
 assert.doesNotMatch(variant,/TarotCaritasManifestationAudio/);
 // Existing visual timing and phase/lifecycle transitions must still run.
 assert.match(variant,/CARITAS_MANIFESTATION_DURATION_MS\s*=\s*5500/);
 const start=variant.indexOf('if(!caritasInvocation.locked||caritasInvocation.phase!=="idle"||!caritasShiorielAtlas)return false;');
 const end=variant.indexOf('clear({keepCards=false}',start);
 assert(start>=0&&end>start);
 const sequence=variant.slice(start,end);
 assert.match(sequence,/caritasInvocation.phase="charging"/);
 assert.match(sequence,/caritasInvocation.phase="revealed"/);
 assert.match(sequence,/caritasInvocation.elapsed=CARITAS_MANIFESTATION_DURATION_MS/);
 assert.match(sequence,/caritasInvocation.paused=true/);
 assert.match(sequence,/caritasInvocation.paused=false/);
 assert.doesNotMatch(sequence,/AudioContext|\.play\(|createOscillator/);
});

test('rescued Caritas presentation is suppressed before the first scene reveal without completing the event',()=>{
 const prepare=variant.indexOf('window.TarotHoshisunaEntry?.prepare();');
 const reveal=variant.indexOf('document.body.classList.add("scene-rendered");',prepare);
 assert.ok(prepare>=0&&reveal>prepare);
 const initial=variant.slice(prepare,variant.indexOf('await loadCollision();',prepare));
 assert.match(initial,/if \(window\.TarotHoshisunaEntry\?\.rescued\)\s*document\.body\.classList\.add\("caritas-resume-hidden"\)/);
 assert.ok(variant.indexOf('document.body.classList.add("caritas-resume-hidden")',prepare)<reveal);
 assert.match(scene,/body\.caritas-resume-hidden \.hoshi-caritas\{display:none!important\}/);
 assert.doesNotMatch(initial,/caritas-departed|saveRescue\(|setActive\(/);
});

test('rescued Continue suppresses the independent Canvas silhouette before encounter completion',()=>{
 const paint=fn(variant,'paintCaritasMiasma','drawActors');
 const run=new Function('hoshisunaIsolated','caritasAbyss','document','caritasAbyssMasks','caritasAbyssOrigin','scale','ctx',paint+'\npaintCaritasMiasma();');
 function exercise(classes=[],phase='edge',isolated=true){
  const draws=[],actor={dataset:{worldX:'950.5',worldY:'166.6',worldW:'125',worldH:'96'},querySelector:()=>({})};
  let maskReads=0;
  run(isolated,{phase,opacity:0,clock:0},
   {body:{classList:{contains:name=>classes.includes(name)}},querySelector:()=>actor},
   ()=>{maskReads++;return {edge:'edge',flood:['heart']};},
   ()=>({x:0,y:0}),{x:1,y:1},{save(){},restore(){},drawImage(...args){draws.push(args);}});
  return {maskReads,draws:draws.map(a=>a[0])};
 }
 assert.deepEqual(exercise(['caritas-resume-hidden']),{maskReads:0,draws:[]});
 assert.deepEqual(exercise(['caritas-departed']),{maskReads:0,draws:[]});
 assert.deepEqual(exercise([],'cleared'),{maskReads:0,draws:[]});
 assert.deepEqual(exercise([],'edge',false),{maskReads:0,draws:[]});
 assert.deepEqual(exercise(),{maskReads:1,draws:['edge','heart']});
});
