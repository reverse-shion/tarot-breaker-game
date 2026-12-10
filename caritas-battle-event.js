/* Caritas: main shared dialogue -> main official interaction choice -> tarot battle. */
(function(){
"use strict";
const params=new URLSearchParams(location.search);
const publicEntry=window.TarotHoshisunaEntry;
if(!location.pathname.endsWith("/hoshisuna-main.html")||(!publicEntry?.publicMode&&params.get("dev")!=="hoshisuna"))return;
// Explicit preview URL only. The ordinary ?dev=hoshisuna encounter keeps all
// previously saved battle resume semantics; replay never reads or writes them.
const previewMode=!publicEntry&&params.getAll("preview").length===1?params.get("preview"):null;
const encounterPreview=previewMode==="encounter";
const actorEditorPreview=encounterPreview&&params.get("editor")==="actors";
const transformationReplay=previewMode==="manifestation"||encounterPreview;
const usesApproachLine=!transformationReplay||(encounterPreview&&!actorEditorPreview);
const C=window.CaritasBattleCore, S=window.CaritasSpecialState;
const tactical=C?.RULES==='tactical-v1';
const CARD_IMAGES=Object.freeze({月:"./assets/tarot/major/18-the-moon.webp",力:"./assets/tarot/major/08-strength.webp",星:"./assets/tarot/major/17-the-star.webp"});
const SHORT_READING_TITLES=Object.freeze({
 "不安":"恐れの正体","秘密":"知らない自分","無意識":"答えのない場所",
 "忍耐":"怒りを意志へ","自制":"恐れと踏み出す","勇気":"衝動を形に",
 "希望":"願いを目印に","癒し":"心を開いて","願い":"応えられる場所"
});
if(!C){console.error("[Caritas] Battle core missing");return;}
const onceKey=publicEntry?null:"tb:dev:caritas:word-guide-once";
const OWNER="hoshisuna_caritas_prompt";
const APPROACH_RADIUS=88,REARM_RADIUS=145;
const CARITAS_GAZE=Object.freeze({x:1013,y:210});
const faceCaritas=()=>window.TarotStage?.perform?.({type:"face",actor:"shion",target:CARITAS_GAZE});
// Turn Shion sideways toward the actual companion, without moving either actor.
// The stage engine uses the original left/right map sprite.
function faceShioponSide(){
 const actors=window.TarotStage?.getState?.().actors;
 const shion=actors?.shion,companion=actors?.shiopon;
 if(!Number.isFinite(shion?.x)||!Number.isFinite(shion?.y)||!Number.isFinite(companion?.x))return;
 const side=companion.x>=shion.x?1:-1;
 window.TarotStage?.perform?.({type:"face",actor:"shion",target:{x:shion.x+side*64,y:shion.y}});
}

// Latest approved Caritas encounter dialogue (2026-10-31).
// Each row is one official shared-main dialogue window. Preserve character wording.
const NOTICE=[
 ["シオン","……しおぽん、待て。星獣がいる。"],
 ["シオン","滅多に星の国に来ないのに……何か様子がおかしい。"],
 ["シオン","黒紫の靄が……体を覆っている。"]
];
const INSPECT_CHOICE="星獣を包む黒紫の靄が揺れている。……調べてみるか？";
const INTRO=[
 ["カリタス","く、苦しい……アビスが体を侵蝕するなぞとは……"],
 ["シオン","あの星獣、言葉が話せるぞ、しおぽん。"],
 ["しおぽん","ほんとなの！？"],
 ["カリタス","アビス……どうしてだ……この世の理が崩れたとでもいうのか。"],
 ["カリタス","まさか……"],
 ["カリタス","二人とも近づくでない。"],
 ["カリタス","今の私は何をするか分からんぞ！"]
];
// Shiopon's protective move is his own decision after warning, never silent staging.
const SCOUT_REQUEST=[
 ["しおぽん","アビスが喰べてる？ そんな事って……"],
 ["しおぽん","シオンさん。あの子、なんだか苦しそうなの。"],
 ["しおぽん","……助けなきゃ。"],
 ["シオン","待て、しおぽん。あの黒い靄……危険だ。近づくな。"],
 ["しおぽん","でも……あの子、喰べられて声が消えちゃいそうなの。"],
 ["しおぽん","確かめてくるの！"],
 ["シオン","……しおぽん！"]
];
const SCOUT_REPORT=[
 ["しおぽん","……っ！闇が広がる！"],
 ["シオン","まずい……このままじゃ、あの星獣が呑まれる。"],
 ["シオン","……何とか助けないと。"]
];
const TAROT_DECLARATION=[["シオン","タロット展開！！"]];
const SHIOPON_CALL=[["シオン","いくぞ、しおぽん。"]];
const SHIOPON_REPLY=[["しおぽん","はい、シオンさん。"]];
const INVOCATION=[
 ["シオン","言の葉は鍵、星の光は道しるべ。"],
 ["シオン","ステラン、ステラン、ステランーーー 来臨せよ、汝ーーシオリエル！"]
];
const REVEAL=[["シオリエル","シオン。星獣が完全に喰べられる前に、闇から解き放つ。"]];
let root,prompt,dialogue,cardBox,ui={},story="idle",battle=C.newGame();
let caritasView=null,caritasResponse="",caritasNamed=false;
const caritasDisplayName=()=>caritasNamed?"カリタス":"星獣";
const caritasDisplayText=value=>caritasNamed?String(value):String(value).replaceAll("カリタス","星獣");
function renderCaritas(){
 // Presentation-only speaking cue. The battle actor's glow follows the
 // canonical shared-dialogue speaker; do not mutate art, turns or saves.
 const speaker=dialogueBusy?dialogueLines[dialogueIndex]?.[0]:null;
 if(root)root.dataset.actorSpeaking=speaker==="シオン"?"shion":speaker==="シオリエル"?"shioriel":speaker==="シオン＆シオリエル"?"both":"none";
 ui.camera?.update({phase:story,special:record.special.phase,waiting:aiBusy,short:record.special.playbackMode==='short',
  speaker,tactical});
 const visible=getBattleView();
 caritasView?.update({dark:visible.dark,phase:story,special:record.special.phase,
  finisher:visible.phase==="finisher",speaking:dialogueBusy&&dialogueLines[dialogueIndex]?.[0]==="カリタス",response:caritasResponse});
}
 const aiSessionId=(globalThis.crypto?.randomUUID?.()||"00000000-0000-4000-8000-"+Math.random().toString(16).slice(2).padEnd(12,"0"));
 let aiLastState=null,aiBusy=false,aiPendingRequest=null,aiPendingText="";
const AI_CALL_LIMIT=3;
let aiCalls=0,aiPanelOpen=false,aiRetryAt=0;
let once=false,busy=false,done=false,armed=true,noticed=false,owned=false,dialogueBusy=false;
let dialogueLines=[],dialogueIndex=0,afterDialogue=null,timer=0,toastTimer=0;
let cinematicTimer=0,cinematicCallback=null,remaining=0,startedAt=0,pageAway=false;
let pendingRegroupNext=null;
let victoryCueStarted=false;
let modalIndex=-1,readingOpen=false,deliveryMethod=null,committing=false,visualBattle=null,attempts=0;
let modalReturnFocus=null; // Shared by card tap and modal keyboard handlers.
let firstWrittenDelivered=false;
let readingStepPending=false,readingStepAnimating=false;
// Presentation-only record of which heart voices this encounter already spoke.
let heartVoiceTurns=Object.create(null);
let summaryEditing=false; // Presentation only; never persisted or used for scoring.
// Presentation-only; no save state and no influence on battle arithmetic.
const viewedReadingCards=new Set();
// Display-only values. The fixed bonus itself is owned by the battle core.
const RESONANCE_UI=Object.freeze({writtenFirst:50,writtenLater:25,gainPulseMs:1300});
let lastPresentedResonance=null,gainPulseTimer=0,aiRetryVisible=false;
const SAVE_KEY=tactical?"tb:dev:hoshisuna:caritas-tactical-v1":"tb:dev:hoshisuna:caritas-full-reading-v1",SAVE_VERSION=15;
// In-memory revision-aware storage for author preview. The real dev battle
// checkpoint is untouched, including when preview reaches combat.
let replaySavedRaw=null;
const replayStore=Object.freeze({
 getItem:key=>key===SAVE_KEY?replaySavedRaw:null,
 setItem:(key,value)=>{if(key!==SAVE_KEY)throw Error("invalid-replay-key");replaySavedRaw=String(value);}
});
const checkpointStore=publicEntry||transformationReplay?replayStore:localStorage;
const runId=()=>globalThis.crypto?.randomUUID?.()||"caritas-"+Date.now()+"-"+Math.random().toString(36).slice(2);
let record=S.create(battle,runId()),savedRaw=null,saveBlocked=false,recovery=false,retrySave=null;
const HEART_VOICE_KEY="tb:dev:caritas:heart-voice:";
function loadHeartVoiceTurns(){
 heartVoiceTurns=Object.create(null);
 try{
  if(publicEntry)return;
  const value=JSON.parse(sessionStorage.getItem(HEART_VOICE_KEY+record.battleRunId)||"{}");
  if(!value||typeof value!=="object"||Array.isArray(value))return;
  for(const state of ["closed","storm","wavering"]){
   if(Number.isInteger(value[state])&&value[state]>=0&&value[state]<=1000)heartVoiceTurns[state]=value[state];
  }
 }catch(_){ /* Private browsing leaves voice flags in memory for this run. */ }
}
function readingPagesForCurrent(s){
 return tactical?C.readingPages(s,{stormVoiceHeardThisTurn:heartVoiceTurns.storm===s.turn}):C.readingPages(s);
}
function playHeartVoiceOnce(){
 if(!tactical||story!=="battle"||dialogueBusy||suspended()||!(battle.phase==="read"||battle.phase==="finisher"))return false;
 const state=C.stateFor(battle.dark);
 if(state==="freed"||Object.prototype.hasOwnProperty.call(heartVoiceTurns,state))return false;
 const voice=C.observation(battle).voices;
 if(!Array.isArray(voice)||!voice.length)return false;
 heartVoiceTurns[state]=battle.turn;
 try{if(!publicEntry)sessionStorage.setItem(HEART_VOICE_KEY+record.battleRunId,JSON.stringify(heartVoiceTurns));}catch(_){}
 saySequence(voice.map(line=>["カリタス",line]),()=>render());
 return true;
}

const specialLocked=()=>record.special.committed||saveBlocked||recovery;
function getBattleView(){return visualBattle||battle;}
function recoveryScreen(){
 cancelSpecialEffect();
 ui.victoryLight.hidden=true;
 recovery=true;saveBlocked=true;busy=true;lock();root.hidden=false;story="recovery";root.dataset.phase=story;
 dialogue?.hide();dialogueBusy=false;
 showSaveProblem("戦闘記録を確認できません。結果の重複を防ぐため、進行を停止しました。",null,true);
}
function showSaveProblem(message,retry,corrupt=false){
 root.dataset.saveError="true";ui.saveProblem.replaceChildren();ui.saveProblem.hidden=false;
 ui.saveProblem.append(newEl("p","",message));
 const button=newEl("button","",corrupt?"もう一度読み込む":"再試行");button.type="button";
 button.addEventListener("click",()=>{if(corrupt){location.reload();return;}retry?.();});ui.saveProblem.append(button);
 if(corrupt){const title=newEl("button","","タイトルへ戻る");title.addEventListener("click",()=>{location.href="./index.html";});ui.saveProblem.append(title);}
 else if(!record.special.committed&&(story==="selecting"||["read","finisher"].includes(battle.phase))){const back=newEl("button","","戻る");back.addEventListener("click",()=>{saveBlocked=false;root.dataset.saveError="false";ui.saveProblem.hidden=true;retrySave=null;if(story!=="selecting"){committing=false;readingOpen=true;render();}});ui.saveProblem.append(back);}
}
function persist(next,onSuccess,expectedRaw=savedRaw){
 try{
  if(recovery||expectedRaw!==savedRaw)return false;
  const result=S.write(checkpointStore,SAVE_KEY,expectedRaw,next);
  record=result.record;savedRaw=result.raw;root.dataset.saveError="false";saveBlocked=false;retrySave=null;ui.saveProblem.hidden=true;
  onSuccess?.();return true;
 }catch(error){
  if(error.message==="revision-conflict"){recoveryScreen();return false;}
  saveBlocked=true;retrySave=()=>persist(next,onSuccess,expectedRaw);
  showSaveProblem("戦闘記録を保存できません。進行を止めています。",retrySave);return false;
 }
}
function checkpoint(){
 return persist({...record,version:SAVE_VERSION,battle,firstWrittenDelivered,aiCalls,aiConfirmedCalls:aiCalls});
}
function clearCheckpoint(onSuccess){
 // Only legacy retreat/dialogue paths use this receipt; special DONE is retained.
 return persist({...record,battle:null,firstWrittenDelivered,aiCalls,aiConfirmedCalls:aiCalls},onSuccess);
}
function restoreCheckpoint(){
 // Dedicated preview starts before the first encounter on every page load.
 // Existing localStorage data is not inspected, reset or overwritten.
 if(publicEntry||transformationReplay)return false;
 try{
  savedRaw=checkpointStore.getItem(SAVE_KEY);if(!savedRaw)return false;
  const data=JSON.parse(savedRaw);record=S.migrate(data,runId());
  firstWrittenDelivered=record.firstWrittenDelivered;aiCalls=record.aiCalls;
  loadHeartVoiceTurns();
  if(!record.battle)return false;
  if(tactical&&record.battle.rules!==C.RULES)throw Error("tactical-save-mismatch");
  if(tactical&&record.battle.phase==="finisher"&&!C.canSkill(record.battle))throw Error("tactical-finisher-mismatch");
  battle=record.battle;visualBattle=null;readingOpen=false;attempts=1;noticed=true;busy=true;lock();root.hidden=false;story="battle";root.dataset.phase="battle";
  window.dispatchEvent(new Event("tarot-breaker:hoshisuna-battle-start"));
  if(record.special.committed){
   if(record.special.phase!=="DONE")window.TarotHoshisunaManifestation?.deployCards?.({instant:true});
   playSpecialSequence();return true;
  }
  if(battle.phase==="ending"){render();beginEnding();}
  else if(battle.phase==="defeat"){render();beginRetreat();}
  else render();return true;
 }catch(_){recoveryScreen();return true;}
}
function commitSpecialSelection(cardId,playbackMode){
 if(specialLocked()||(story!=="selecting"&&!(tactical&&story==="battle"))||dialogueBusy||aiBusy||committing||suspended())return;
 const next=S.commit({...record,battle,firstWrittenDelivered,aiCalls,aiConfirmedCalls:aiCalls},cardId,playbackMode);
 return persist(next,()=>{battle=record.battle;playSpecialSequence();});
}
function transitionSpecial(nextPhase,options){
 if(saveBlocked||recovery||!record.special.committed)return false;
 const next=S.transition(record,nextPhase,options);
 return persist(next,()=>{battle=record.battle;playSpecialSequence();});
}
function applySpecialResolution(){
 if(record.special.phase!=="PURIFICATION"||record.special.resolutionApplied)return;
 return transitionSpecial("CARITAS_REPLY");
}
// Source art stays intact. CSS frames only the faces; technique art can be added
// later through this isolated encounter's optional same-origin image slot.
const CUTINS={shion:"./assets/battle/cutins/shion-cutin.webp",shioriel:"./assets/battle/cutins/shioriel-cutin.webp"};
// The elder beast knows more than he says: no exposition about future time.
// The user-authored three-act farewell uses the existing shared main dialogue.
// Speaker ID stays "カリタス"; before his self-introduction the player sees 星獣.
const FAREWELL_OPEN=[
 ["カリタス","迷惑をかけたな。"],
 ["シオン","もう大丈夫なのか？ 一体、何が起きたんだ。"],
 ["カリタス","分からぬ。アビスに呑まれるなど思いもせず、ただ己の弱さを恥じていた。"]
];
// The creature lifts its head using the first six approved map frames.
const FAREWELL_MEMORY=[
 ["カリタス","それでも、闇の底で二人の言葉が聞こえた。礼を言う。"],
 ["シオン","無事でよかった。"]
];
const FAREWELL_SECRET=[
 ["カリタス","長き旅路の果てに、こうしてお目にかかれるとは。しおぽんさ――"],
 ["カリタス","いや。忘れてくれ。"],
 ["シオン","今、何を言いかけた。"],
 ["カリタス","それは、私の口から語ることではない。"],
 ["シオン","そうか。"]
];
const CARITAS_REVEAL_LINE="私はカリタス。慈愛のカリタス。";
const FAREWELL=[
 ["カリタス","シオン。この先は、決して優しい道ではない。"],
 ["シオン","ああ。それでも進む。"],
 ["カリタス","今の言葉を忘れぬようにな。"],
 ["カリタス",CARITAS_REVEAL_LINE],
 ["カリタス","お前たちの旅路に、星の導きがあらんことを。"],
 ["カリタス","また会おう。"]
];
const CARITAS_REVEAL_INDEX=FAREWELL.findIndex(line=>line[1]===CARITAS_REVEAL_LINE);
const AFTER_FAREWELL=[
 ["シオン","慈愛のカリタス、か。"],
 ["しおぽん","シオンさん。"]
];
const FAREWELL_CLOSE=[["シオン","タロットクローズ。"]];
const FAREWELL_DEPART=[
 ["シオン","さあ、星砂に急ごう。"],
 ["しおぽん","はいなの〜！"]
];
const FAREWELL_CLOSE_PAUSE_MS=1100;
const VICTORY_FADE_MS=1200, MAP_REVEAL_MS=650;
const suspended=()=>pageAway||document.hidden;
function armCinematic(){
 if(!cinematicCallback||suspended())return;
 startedAt=performance.now();
 cinematicTimer=setTimeout(()=>{
   cinematicTimer=0;
   if(suspended()){remaining=Math.max(0,remaining-(performance.now()-startedAt));return;}
   const next=cinematicCallback;cinematicCallback=null;remaining=0;next();
 },remaining);
}
function stage(name,duration,next){
 clearTimeout(cinematicTimer);cinematicTimer=0;
 story=name;root.dataset.phase=name;render();
 cinematicCallback=next;remaining=duration;armCinematic();
}
function playReadingImpact(hasDamage,apply){
 if(!tactical||!ui.camera){stage("word-strike",1050,apply);return;}
 const finish=()=>{if(!specialLocked())apply();};
 stage("word-card",180,()=>{
  if(specialLocked())return;
  stage("word-resonance",560,()=>{
   if(specialLocked())return;
   if(hasDamage)stage("word-strike",1050,finish);
   else finish();
  });
 });
}
function pauseCinematic(){
 pauseSpecialEffect();
 window.TarotHoshisunaManifestation?.pause?.();
 if(cinematicTimer){clearTimeout(cinematicTimer);cinematicTimer=0;remaining=Math.max(0,remaining-(performance.now()-startedAt));}
 root.dataset.paused="true";
 ui.victoryLight.dataset.paused="true";
}
function resumeCinematic(){
 resumeSpecialEffect();
 if(suspended())return;
 window.TarotHoshisunaManifestation?.resume?.();
 root.dataset.paused="false";
 ui.victoryLight.dataset.paused="false";
 if(pendingRegroupNext){const next=pendingRegroupNext;pendingRegroupNext=null;next();}
 if(!cinematicTimer)armCinematic();
}
function beginBattle(){
 preloadSpecialArt();
 story="battle";root.dataset.phase="battle";modalIndex=-1;readingOpen=false;committing=false;
 checkpoint();render();
 window.dispatchEvent(new Event("tarot-breaker:hoshisuna-battle-start"));
 if(!once){once=true;try{if(onceKey)sessionStorage.setItem(onceKey,"1");}catch(_){}toast("月・力・星のカードをタップして意味を選ぼう");}
 playHeartVoiceOnce();
}
const TECHNIQUES=Object.freeze({
 '18-the-moon':{
  name:'月',meaning:'分からない想いと向き合う',title:'星幻迷宮',chant:'星幻迷宮\nアストラル・ミラージュ！！',reading:'アストラル・ミラージュ',art:'./assets/battle/special/shioriel-18-astral-mirage.webp',
  shion:'ここにいる。話せるところからでいい。',
  shioriel:'シオン。声が途切れても、続きを待とう。',
  reply:'……お前たちが憎くてたまらなかった。心からそう思ってしまう自分が……怖かった。'
 },
 '08-strength':{
  name:'力',meaning:'弱さを責めず向き合い方を選ぶ',title:'星獣咆哮',chant:'星獣咆哮\nアストラル・ブレイヴ！！',reading:'アストラル・ブレイヴ',art:'./assets/battle/special/shioriel-08-astral-brave.webp',
  shion:'少し、俺たちにも預けてくれ。',
  shioriel:'シオン。どんな攻撃でも私の翼で受けよう。',
  reply:'……預けるのは、負けだと思っていた。……こんなに、息が楽になるのか。'
 },
 '17-the-star':{
  name:'星',meaning:'未来を決めつけず希望を探す',title:'星望祈願',chant:'星望祈願\nアストラル・グリモワール！！',reading:'アストラル・グリモワール',art:'./assets/battle/special/shioriel-17-astral-grimoire.webp',
  shion:'帰りたい場所は、あるか？',
  shioriel:'シオン。闇に迷わないように、道に星を灯そう。',
  reply:'もう戻れないと思っていた。……今は……星界の草原でゆっくりしたい。'
 }
});
let selectedCard=null,shortPlayback=false,effectGeneration=0,activeEffect=null;
// Card-specific purification remains. Fullscreen technique art is stationary;
// atmospheric light and smoke in CSS carry the motion without exposing image edges.
// No state, bonuses, durations, or completion order are changed.
const TECHNIQUE_MOTION=Object.freeze({
 '18-the-moon':{
  purify:[{opacity:0,transform:'scale(.85)'},{opacity:.86,transform:'scale(1.1)'},{opacity:0,transform:'scale(1.28)'}]
 },
 '08-strength':{
  purify:[{opacity:0,transform:'scale(.65)'},{opacity:1,transform:'scale(1.23)'},{opacity:0,transform:'scale(1.42)'}]
 },
 '17-the-star':{
  purify:[{opacity:0,transform:'translate3d(0,7%,0) scale(.78)'},{opacity:.9,transform:'translate3d(0,0,0) scale(1.06)'},{opacity:0,transform:'translate3d(0,-5%,0) scale(1.24)'}]
 }
});
const preloaded=new Map();
function preloadSpecialArt(){
 for(const [id,tech] of Object.entries(TECHNIQUES)){
  if(preloaded.has(id))continue;
  const state={status:'loading',image:null};preloaded.set(id,state);
  if(typeof Image==='undefined'){state.status='failed';continue;}
  const img=new Image();state.image=img;img.decoding='async';
  img.onerror=()=>{state.status='failed';};
  img.onload=async()=>{try{if(img.decode)await img.decode();if(img.naturalWidth<=0)throw Error('empty-image');if(state.status!=='failed')state.status='ready';}catch(_){state.status='failed';}};
  img.src=tech.art;
 }
}
function cancelSpecialEffect(){
 effectGeneration++;
 if(activeEffect){clearTimeout(activeEffect.timer);activeEffect.animation?.cancel?.();activeEffect=null;}
}
// The watchdog counts visible time only. WAAPI finished is the normal completion
// signal; missing completion events use the same generation/phase-checked finish.
function runSpecialEffect(el,duration,callback,kind='hold'){
 cancelSpecialEffect();const generation=effectGeneration,phase=record.special.phase;
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const job={generation,phase,elapsed:0,last:performance.now(),timer:0,animation:null};activeEffect=job;
 const valid=()=>activeEffect===job&&effectGeneration===generation&&record.special.phase===phase&&!saveBlocked&&!recovery;
 function complete(){if(!valid()||suspended())return;cancelSpecialEffect();callback();}
 if(el?.animate&&!reduced&&kind!=='hold'&&kind!=='art'){
  // The artwork itself never pans, shrinks or zooms; only purification/cut-in effects animate.
  const motion=TECHNIQUE_MOTION[record.special.cardId];
  const frames=kind==='purify'?(motion?.purify||[{opacity:0,transform:'scale(.8)'},{opacity:1,transform:'scale(1.1)'}])
   :[{opacity:0,transform:'translateX(-1.5vw)'},{opacity:1,transform:'translateX(0)'}];
  job.animation=el.animate(frames,{duration,fill:'forwards',easing:'ease-in-out'});
  job.animation.finished.then(complete,()=>{});
  if(suspended())job.animation.pause();
 }
 function watch(){
  if(!valid())return;
  const now=performance.now();if(!suspended())job.elapsed+=Math.max(0,now-job.last);job.last=now;
  if(job.elapsed>=duration+(job.animation?160:0)){complete();return;}
  job.timer=setTimeout(watch,Math.min(32,Math.max(1,duration-job.elapsed)));
 }
 job.resume=()=>{if(!job.timer)job.timer=setTimeout(watch,1);};
 job.timer=setTimeout(watch,Math.min(32,duration));
}
function pauseSpecialEffect(){
 if(!activeEffect||!activeEffect.timer)return;
 const job=activeEffect;job.elapsed+=Math.max(0,performance.now()-job.last);job.last=performance.now();
 clearTimeout(job.timer);job.timer=0;job.animation?.pause?.();
}
function resumeSpecialEffect(){
 if(suspended()||!activeEffect)return;
 // Recreate only a missing-event watchdog; retain animation currentTime.
 const job=activeEffect;job.last=performance.now();job.animation?.play?.();
 if(job.resume)job.resume();
}
function specialVisibleWait(ms,callback){
 cancelSpecialEffect();const phase=record.special.phase,generation=effectGeneration;
 const job={phase,generation,elapsed:0,last:performance.now(),timer:0};activeEffect=job;
 const tick=()=>{
  if(activeEffect!==job||generation!==effectGeneration||record.special.phase!==phase||saveBlocked||recovery)return;
  const now=performance.now();if(!suspended())job.elapsed+=now-job.last;job.last=now;
  const ready=preloaded.get(record.special.cardId)?.status;
  if(!suspended()&&(ready!=='loading'||job.elapsed>=ms)){cancelSpecialEffect();callback(ready==='ready');return;}
  job.timer=setTimeout(tick,Math.min(32,Math.max(1,ms-job.elapsed)));
 };
 job.resume=()=>{if(!job.timer)job.timer=setTimeout(()=>{job.timer=0;tick();},1);};
 job.timer=setTimeout(tick,1);
}
function openSpecialSelection(){
 if(specialLocked()||story!=='battle'||battle.phase!=='finisher'||battle.resonance!==100||battle.used||!C.canSkill(battle)||dialogueBusy||aiBusy||committing||suspended())return;
 // The tactical climax stays single-tap. The accumulated meanings of all
 // delivered readings (including written readings) decide which of the three
 // authored techniques to perform; never randomly choose and never ask again.
 if(tactical){
  selectedCard=C.finisherTechnique(battle).cardId;
  shortPlayback=false;
  commitSpecialSelection(selectedCard,'normal');
  return;
 }
 story='selecting';root.dataset.phase=story;selectedCard=null;shortPlayback=false;render();renderSpecialSelection();
}
function renderSpecialSelection(){
 ui.selection.replaceChildren();ui.selection.hidden=false;ui.selection.append(newEl('h2','','どのカードの言葉を届けますか？'));
 const row=newEl('div','cb-special-cards');
 for(const [id,t] of Object.entries(TECHNIQUES)){
  const btn=newEl('button','cb-special-card');btn.type='button';btn.setAttribute('aria-pressed',String(selectedCard===id));
  const img=newEl('img');img.src=CARD_IMAGES[t.name];img.alt=t.name;btn.append(img,newEl('span','',t.name));
  btn.addEventListener('click',()=>{if(specialLocked()||story!=='selecting'||suspended())return;selectedCard=id;shortPlayback=false;renderSpecialSelection();});row.append(btn);
 }
 ui.selection.append(row);
 const tech=TECHNIQUES[selectedCard],detail=newEl('div','cb-special-meaning');
 if(tech){
  detail.append(newEl('strong','cb-special-title',tech.title),
   newEl('span','cb-special-reading',tech.reading),
   newEl('p','cb-special-description',tech.meaning));
 }else{
  detail.append(newEl('p','cb-special-description','月・力・星から届けたい言葉を選ぶ'));
 }
 ui.selection.append(detail);
 if(tech&&record.seenTechniques[selectedCard]===true){
  const label=newEl('label','cb-special-short'),input=newEl('input');input.type='checkbox';input.checked=shortPlayback;
  input.addEventListener('change',()=>{if(!specialLocked()&&story==='selecting')shortPlayback=input.checked;});label.append(input,newEl('span','','演出を短縮'));ui.selection.append(label);
 }
 const back=newEl('button','','戻る');back.type='button';back.addEventListener('click',()=>{if(specialLocked()||story!=='selecting')return;story='battle';root.dataset.phase=story;ui.selection.hidden=true;render();});
 const confirm=newEl('button','','このカードの言葉を届ける');confirm.type='button';confirm.disabled=!tech;
 confirm.addEventListener('click',()=>{if(!selectedCard||specialLocked()||story!=='selecting')return;commitSpecialSelection(selectedCard,shortPlayback?'short':'normal');});ui.selection.append(back,confirm);
}
function playSpecialSequence(){
 cancelSpecialEffect();dialogue?.hide();dialogueBusy=false;dialogueLines=[];afterDialogue=null;root.dataset.dialogueBusy="false";
 const p=record.special.phase,t=TECHNIQUES[record.special.cardId],short=record.special.playbackMode==='short';
 ui.selection.hidden=true;ui.artPlayback.hidden=true;root.dataset.special=p;root.dataset.card=record.special.cardId;
 document.body.classList.add('caritas-special-active');committing=true;visualBattle=null;
 if(p==='DONE'){returnToMap();return;}
 story='special';root.dataset.phase='special';render();
 // Victory starts only once purification has completed its durable state transition.
 // Keep the field transport muted until the actual map return.
 if(p==='CARITAS_REPLY'){
  victoryCueStarted=true;
  window.dispatchEvent(new Event("tarot-breaker:hoshisuna-battle-stop"));
  window.dispatchEvent(new CustomEvent("tarot-breaker:hoshisuna-victory-start",{detail:{source:OWNER}}));
 }
 const linePhases={SHION_LINE:['シオン',t.shion,'SHIORIEL_LINE'],SHIORIEL_LINE:['シオリエル',t.shioriel,'DUAL_INCANTATION'],DUAL_INCANTATION:['シオン＆シオリエル',t.chant,'ART_PLAYBACK'],CARITAS_REPLY:['カリタス',t.reply,'FAREWELL']};
 if(linePhases[p]){
  const [speaker,text,next]=linePhases[p];
  const speak=()=>saySequence([[speaker,text]],()=>transitionSpecial(next));
  // Let the first musical phrase and the clearing light land before dialogue.
  if(p==='CARITAS_REPLY')runSpecialEffect(null,short?1200:6400,speak);
  else speak();
  if(['SHION_LINE','SHIORIEL_LINE','DUAL_INCANTATION'].includes(p))runSpecialEffect(ui.cutin,short?120:600,()=>{},'entry');
 }else if(p==='FAREWELL'){
  playMapFarewell(()=>transitionSpecial('RETURNING'));
 }else if(p==='ART_PLAYBACK'){
  // Shared dialogue is hidden before any art frame becomes visible.
  root.style.setProperty?.('--cb-special-visual-duration',short?'600ms':'2600ms');
  // The two-line incantation already names the skill; give its full-screen art a clean stage.
  root.dataset.artReady='loading';ui.artPlayback.hidden=false;ui.artImage.hidden=true;ui.artBackdrop.hidden=true;
  specialVisibleWait(1200,ready=>{
   if(ready){ui.artImage=preloaded.get(record.special.cardId).image;ui.artImage.className='cb-special-foreground';ui.artImage.alt=t.title+'の共鳴解放イラスト';ui.artImage.hidden=false;ui.artPlayback.replaceChildren(ui.artImage);}
   root.dataset.artReady=String(ready);
   runSpecialEffect(ui.artImage,short?600:2600,()=>transitionSpecial('PURIFICATION',{imageDisplayed:ready&&ui.artImage.naturalWidth>0}),'art');
  });
 }else if(p==='PURIFICATION'){playPurification(short);}
 else if(p==='RETURNING'){fadeMapFarewell(()=>transitionSpecial('DONE'));}
}
function playPurification(short){root.style.setProperty?.('--cb-purification',short?'450ms':'1100ms');runSpecialEffect(ui.release,short?450:1100,applySpecialResolution,'purify');}
function returnToMap(){
 if(record.special.phase!=='DONE'||!record.special.completed)return;
 document.body.classList.remove('caritas-special-active');finish();
}

function faceShionToCards(){
 const shion=window.TarotStage?.getState?.().actors?.shion;
 if(!Number.isFinite(shion?.x)||!Number.isFinite(shion?.y))return;
 window.TarotStage?.perform?.({type:"face",actor:"shion",target:{x:shion.x,y:shion.y+60}});
}
function faceShionAhead(){
 const shion=window.TarotStage?.getState?.().actors?.shion;
 if(!Number.isFinite(shion?.x)||!Number.isFinite(shion?.y))return;
 window.TarotStage?.perform?.({type:"face",actor:"shion",target:{x:shion.x,y:shion.y-60}});
}
function faceShioponAway(){
 window.TarotStage?.perform?.({type:"face",actor:"shiopon",target:CARITAS_GAZE});
}
function showFarewellOnMap(){
 // Show the actual Starroad creature and canonical main dialogue, not a clone.
 window.dispatchEvent(new Event("tarot-breaker:hoshisuna-battle-stop"));
 window.dispatchEvent(new CustomEvent("tarot-breaker:hoshisuna-victory-stop",{detail:{source:OWNER}}));
 // Restore the fox, but the three original Tarot cards stay until the Close.
 const manifestation=window.TarotHoshisunaManifestation;
 manifestation?.clear?.({keepCards:true});
 // Reloaded late checkpoints have no in-memory spread; reconstruct it silently.
 if(!manifestation?.getState?.().cardsActive)manifestation?.deployCards?.({instant:true});
 window.TarotHoshisunaAbyss?.setPhase?.("cleared");
 document.body.classList.remove('caritas-special-active');
 root.hidden=true;
 window.dispatchEvent(new CustomEvent("tarot-breaker:hoshisuna-field-return-cue",{detail:{source:OWNER,restart:tactical}}));
 faceCaritas();
}
function playMapFarewell(next){
 if(!tactical||!victoryCueStarted){
  showFarewellOnMap();
  speakMapFarewell(next);
  return;
 }
 victoryCueStarted=false;
 ui.victoryLight.hidden=false;
 ui.victoryLight.dataset.fade="out";
 window.dispatchEvent(new CustomEvent("tarot-breaker:hoshisuna-victory-fade",{detail:{source:OWNER,duration:VICTORY_FADE_MS}}));
 stage("victory-fade-out",VICTORY_FADE_MS,()=>{
  if(recovery||saveBlocked)return;
  showFarewellOnMap();
  ui.victoryLight.dataset.fade="in";
  stage("victory-fade-in",MAP_REVEAL_MS,()=>{
   if(recovery||saveBlocked)return;
   ui.victoryLight.hidden=true;
   speakMapFarewell(next);
  });
 });
}
function speakMapFarewell(next){
 const outro=window.TarotHoshisunaCaritasOutro;
 saySequence(FAREWELL_OPEN,()=>{
  // Face-up and stand-up are separate beats, reusing the same 16 authentic WebPs.
  Promise.resolve(outro?.liftHead?.()??outro?.rise?.()??false).catch(()=>false).then(()=>{
   if(done||recovery||saveBlocked)return;
   saySequence(FAREWELL_MEMORY,()=>{
    // Recognition belongs to the beast's gaze, without a new portrait or HUD.
    faceShioponAway();
    stage("farewell-memory",320,()=>{
     if(done||recovery||saveBlocked)return;
     saySequence(FAREWELL_SECRET,()=>{
      Promise.resolve(outro?.standUp?.()??false).catch(()=>false).then(()=>{
       if(done||recovery||saveBlocked)return;
       faceCaritas();
       saySequence(FAREWELL,next);
      });
     });
    });
   });
  });
 });
}
function playFarewellClose(next){
 if(done||recovery||saveBlocked)return;
 // The three original cards never vanished; Shion simply looks toward them.
 // No second deployment, cut-in, or new illustration.
 faceShionToCards();
 stage("closing-pause",FAREWELL_CLOSE_PAUSE_MS,()=>{
  if(done||recovery||saveBlocked)return;
  saySequence(FAREWELL_CLOSE,()=>{
   window.TarotHoshisunaManifestation?.dismissCards?.();
   stage("closing-light",850,()=>{
    if(done||recovery||saveBlocked)return;
    faceShionAhead();
    // Shion stays still. Before releasing input, Shiopon walks into the exact
    // normal follower position for Shion facing north (56 map pixels behind).
    // Otherwise normal follow begins AFTER unlock and visibly corrects the
    // two separate forward steps. Reuse the map's collision-safe stage route.
    saySequence(FAREWELL_DEPART,()=>{
     const actors=window.TarotStage?.getState?.().actors;
     const shion=actors?.shion,shiopon=actors?.shiopon;
     const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
     if(!valid(shion)||!valid(shiopon)){next();return;}
     const destination={x:shion.x,y:shion.y+56};
     const distance=Math.hypot(destination.x-shiopon.x,destination.y-shiopon.y);
     if(distance<=5){next();return;}
     const duration=Math.max(420,Math.min(1600,distance*7));
     const regroup=window.TarotStage?.perform?.({
      type:"move",actor:"shiopon",target:destination,duration,caritasSafe:true
     });
     Promise.resolve(regroup?.promise).catch(()=>null).then(()=>{
      if(!done&&!recovery&&!saveBlocked)next();
     });
    });
   });
  });
 });
}
function fadeMapFarewell(next){
 showFarewellOnMap();
 const outro=window.TarotHoshisunaCaritasOutro;
 const afterFade=()=>saySequence(AFTER_FAREWELL,()=>playFarewellClose(next));
 if(!outro){afterFade();return;}
 // RETURNING can be resumed directly from a durable save checkpoint.
 Promise.resolve(outro.fade()).catch(()=>false).then(()=>{
  if(done||recovery||saveBlocked)return;
  afterFade();
 });
}
function beginEnding(){
 window.dispatchEvent(new Event("tarot-breaker:hoshisuna-battle-stop"));
 window.dispatchEvent(new CustomEvent("tarot-breaker:hoshisuna-victory-start",{detail:{source:OWNER}}));
 clearTimeout(toastTimer);ui.toast.hidden=true;
 stage("purifying",2600,()=>{
  stage("purified",1100,()=>{
   story="farewell";root.dataset.phase="farewell";
   playMapFarewell(()=>fadeMapFarewell(finish));
  });
 });
}
const newEl=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
function distanceToCaritas(){
 const a=window.TarotStage?.getState?.().actors?.shion;
 if(!a||!Number.isFinite(a.x)||!Number.isFinite(a.y))return Number.POSITIVE_INFINITY;
 return Math.hypot(Math.max(934-a.x,0,a.x-1092),Math.max(150-a.y,0,a.y-272));
}
function sceneReady(){
 return document.body.classList.contains("scene-ready")&&!document.hidden&&
  !window.TarotDialogue?.getState?.().active&&!done;
}
function lock(){
 if(owned)return;
 owned=true;
 window.dispatchEvent(new CustomEvent("tarot-breaker:interaction-start",{detail:{source:OWNER}}));
}
function unlock(){
 if(!owned)return;
 owned=false;
 window.dispatchEvent(new CustomEvent("tarot-breaker:interaction-end",{detail:{source:OWNER}}));
}
function currentLine(){
 if(!dialogueBusy)return;
 const [speaker,text]=dialogueLines[dialogueIndex]||["",""];
 // The name is revealed only after the farewell self-introduction line.
 // Keep the underlying actor ID and dialogue array intact for animation.
 if(dialogueLines===FAREWELL&&dialogueIndex>CARITAS_REVEAL_INDEX)caritasNamed=true;
 // Physical facing is scoped to the seven prebattle scenes only:
 // Shion acknowledges Shiopon sideways during their exchanges, then
 // watches Caritas during its warnings, the crisis and the entire chant.
 if(dialogueLines===NOTICE){
   if(dialogueIndex===0)faceShioponSide();else faceCaritas();
 }else if(dialogueLines===INTRO){
   if(dialogueIndex===1||dialogueIndex===2)faceShioponSide();else faceCaritas();
 }else if(dialogueLines===SCOUT_REQUEST){
   if(dialogueIndex>=1)faceShioponSide();else faceCaritas();
 }else if(dialogueLines===SHIOPON_CALL||dialogueLines===SHIOPON_REPLY){
   faceShioponSide();
 }else if(dialogueLines===SCOUT_REPORT||dialogueLines===TAROT_DECLARATION||
          dialogueLines===INVOCATION||dialogueLines===REVEAL){
   faceCaritas();
 }else if(dialogueLines===FAREWELL_SECRET){
   if(dialogueIndex===4){faceShioponSide();faceShioponAway();}
   else faceCaritas();
 }else if(dialogueLines===FAREWELL||dialogueLines===FAREWELL_OPEN||dialogueLines===FAREWELL_MEMORY){
   faceCaritas();
 }else if(dialogueLines===AFTER_FAREWELL){
   if(dialogueIndex===1)faceShioponSide();else faceCaritas();
 }
 // Pre-transformation resonance: shared particles and shared luminosity.
 // The last invocation text line seals the resonance before transformation.
 if(dialogueLines===INVOCATION){
   if(dialogueIndex===0)window.TarotHoshisunaManifestation?.startChant?.();
   else if(dialogueIndex===1)window.TarotHoshisunaManifestation?.sealChant?.();
 }
 dialogue.show({speaker:speaker==="カリタス"?caritasDisplayName():speaker,
  text:text===CARITAS_REVEAL_LINE||dialogueLines===AFTER_FAREWELL?text:caritasDisplayText(text),
  actor:speaker==="シオン"?"shion":speaker==="シオリエル"?"shioriel":speaker==="しおぽん"?"shiopon":speaker==="シオン＆シオリエル"?"shion-shioriel":"caritas"});
 renderCaritas();
 // The shared controller's instant reveal invalidates its own RAF token in
 // reduced-motion mode. Repair visibility only for this encounter instance.
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
  dialogue.elements.layer.classList.add('visible');dialogue.elements.button.classList.add('visible');
 }
}
// Stage 1: the combat camera is permanent. Dialogue only changes the
// command field; no reading-page measurements, sprite shifts, or map changes.
// Only AI-authored dialogue is paginated. All authored scene arrays retain
// identity for facing and cinematic timing; the shared main window is unchanged.
function paginateWrittenSpeech(value){
 const source=String(value??"").replace(/\r\n?/g,"\n").trim();
 if(!source)return [""];
 const vw=window.innerWidth||360;
 const fontSize=Math.max(18,Math.min(vw*.046,21));
 // Main dialogue uses min(92vw,720px), 20px horizontal padding and 18-21px text.
 const columns=Math.max(12,Math.floor((Math.min(vw*.92,720)-52)/fontSize));
 const pages=[],lines=[];
 let line="",used=0;
 const flush=()=>{
  if(!line)return;
  lines.push(line);line="";used=0;
  if(lines.length===3)pages.push(lines.splice(0).join("\n"));
 };
 for(const char of source){
  if(char==="\n"){flush();continue;}
  const width=/^[\x00-\x7f]$/.test(char)?0.6:1.03;
  if(line&&used+width>columns)flush();
  line+=char;used+=width;
 }
 flush();
 if(lines.length)pages.push(lines.join("\n"));
 return pages;
}
function saySequence(lines,callback,response=""){
 if(!dialogue||!lines?.length)throw new Error("Caritas dialogue not ready");
 dialogueLines=response==="written"?lines.flatMap(([speaker,text])=>paginateWrittenSpeech(text).map(page=>[speaker,page])):lines;
 dialogueIndex=0;afterDialogue=callback;dialogueBusy=true;caritasResponse=response;
 root.dataset.dialogueBusy="true";
 currentLine();
}
function advanceDialogue(){
 if(!dialogueBusy||suspended()||saveBlocked||recovery||story==="choice"||readingStepAnimating)return;
 // The chosen Strength "勇気" makes Shion step, exactly once, AFTER
 // that spoken line and BEFORE the Star line. World/camera remain unchanged.
 if(readingStepPending&&dialogueIndex===1){
  readingStepPending=false;readingStepAnimating=true;
  root.dataset.readingStep="true";
  setTimeout(()=>{
   readingStepAnimating=false;
   if(dialogueBusy&&!suspended())advanceDialogue();
  },560);
  return;
 }
 dialogueIndex++;
 if(dialogueIndex<dialogueLines.length){currentLine();return;}
 dialogue.hide();dialogueBusy=false;dialogueLines=[];
 readingStepPending=false;readingStepAnimating=false;
 root.dataset.dialogueBusy="false";root.dataset.actorSpeaking="none";
 caritasResponse="";renderCaritas();
 const callback=afterDialogue;afterDialogue=null;callback?.();
}
function showPrompt(){
 if(story!=="choice")return;
 // Main uses a standalone, official interaction panel for choices;
 // no extra dialogue window or encounter-specific positioning.
 dialogue.hide();dialogueBusy=false;dialogueLines=[];afterDialogue=null;
 prompt.hidden=false;prompt.classList.add("visible");
}
function hidePrompt(){
 prompt.classList.remove("visible");prompt.hidden=true;
 dialogue.hide();dialogueBusy=false;dialogueLines=[];afterDialogue=null;
}
// Own the stage before the first line. Free-roam follower positions must never
// leak into the fixed seven-scene composition. The existing main dialogue and
// official choice become visible only after the REAL Shiopon is beside Shion.
function beginRegroup(next,lineEntry=false){
 if(story!=="idle"||!armed||busy)return;
 busy=true;story="regroup";lock();faceCaritas();
 const regroup=window.TarotHoshisunaManifestation?.regroup;
 const finish=()=>{
   if(story!=="regroup"||!owned||done)return;
   const show=()=>{if(story==="regroup"&&owned){pendingRegroupNext=null;next();}};
   if(suspended())pendingRegroupNext=show;
   else show();
 };
 const abort=reason=>{
   console.warn("[Caritas] companion could not walk into position:",reason);
   if(story!=="regroup"||!owned||done)return;
   // Never open dialogue if Shiopon could not reach Shion's left safely.
   // Let the player change their approach and trigger the event again.
   pendingRegroupNext=null;story="idle";busy=false;armed=false;unlock();
 };
 if(typeof regroup!=="function"){finish();return;}
 Promise.resolve().then(async()=>{
   if(lineEntry){
     const staged=await window.TarotHoshisunaManifestation?.prepareApproach?.();
     if(!staged?.completed)return {completed:false,reason:staged?.reason||"approach-stage-unavailable"};
     faceCaritas();
     return staged;
   }
   return regroup();
 }).then(out=>{
   if(out?.completed===false){abort(out.reason);return;}
   finish();
 }).catch(error=>abort(error));
}
function notice(lineEntry=false){
 if(story!=="idle"||!armed||!sceneReady()||busy)return;
 if(!lineEntry)noticed=true;
 beginRegroup(()=>{
   noticed=true;
   story="notice";
   saySequence(NOTICE,()=>{story="choice";showPrompt();});
 },lineEntry);
}
function offerAgain(lineEntry=false){
 if(story!=="idle"||!armed||busy)return;
 beginRegroup(()=>{story="choice";showPrompt();},lineEntry);
}
// Called synchronously by the player movement gate, not by a timer or tap probe.
// A fresh northbound attempt reopens the choice after Leave or a failed regroup.
function requestApproach(){
 if(!usesApproachLine||!prompt||!root||story!=="idle"||done||busy||owned||!sceneReady())return false;
 armed=true;
 if(noticed)offerAgain(true);else notice(true);
 return owned;
}
window.TarotCaritasApproach=Object.freeze({request:requestApproach});
function tick(){
 if(!done && publicEntry?.rescued && sceneReady()){completeMapReturn();return;}
 if(story!=="idle"||done||!sceneReady()||usesApproachLine)return;
 const distance=distanceToCaritas();
 // Direct encounter preview opens near the star-beast. Trigger without requiring
 // extra movement, but only while the player is actually in the encounter area.
 if(encounterPreview&&!noticed&&armed&&distance<=REARM_RADIUS){notice();return;}
 if(distance>=REARM_RADIUS){armed=true;return;}
 if(distance<=APPROACH_RADIUS&&armed){
   if(noticed)offerAgain();
   else notice();
 }
}
function leave(){
 if(story!=="choice")return;
 hidePrompt();armed=false;busy=false;story="idle";unlock();
}
function start(){
 if(story!=="choice"||!owned||done||suspended())return;
 hidePrompt();story="intro";
 faceCaritas();
 window.dispatchEvent(new Event("tarot-breaker:caritas-approach"));
 const manifestation=window.TarotHoshisunaManifestation;
 const abyss=window.TarotHoshisunaAbyss;
 function recover(reason){
   console.error("[Caritas] map manifestation failed:",reason);
   manifestation?.clear?.();abyss?.setPhase?.("edge");root.hidden=true;story="choice";showPrompt();
 }
 function deployTarot(){
   saySequence(TAROT_DECLARATION,()=>{
     abyss?.setPhase?.("engulfed");
     if(!manifestation?.deployCards?.()){recover("tarot card back not ready");return;}
     stage("tarot-deploy",650,()=>{
       saySequence(SHIOPON_CALL,()=>{
         story="intro";
         let lineDone=false,moveDone=false,failed=null,continued=false;
         const whenReady=()=>{
           if(!lineDone||continued)return;
           if(failed){continued=true;recover(failed);return;}
           if(!moveDone)return;
           continued=true;
           manifestation.faceFront();
           // Eyes stay on the threatened child for the entire chant.
           faceCaritas();
           story="invocation";
           saySequence(INVOCATION,()=>{
             // Shion continues to face Caritas through the transformation.
             faceCaritas();
             if(!manifestation.begin()){recover("map atlas not ready");return;}
             stage("manifestation",5500,()=>{
               if(!manifestation.reveal()){recover("reveal interrupted");return;}
               story="manifested";root.dataset.phase="manifested";render();
               saySequence(REVEAL,()=>{
                 battle=C.newGame();visualBattle=null;aiCalls=0;aiRetryAt=0;aiPanelOpen=false;deliveryMethod=null;aiPendingRequest=null;aiPendingText="";record={...S.create(battle,runId()),revision:record.revision,seenTechniques:record.seenTechniques,firstWrittenDelivered};heartVoiceTurns=Object.create(null);attempts++;root.hidden=false;
                  window.dispatchEvent(new CustomEvent("tarot-breaker:hoshisuna-transition-start",{detail:{source:OWNER}}));
                  stage("engulfing",2600,beginBattle);
               });
             });
           });
         };
         saySequence(SHIOPON_REPLY,()=>{lineDone=true;whenReady();});
         Promise.resolve(manifestation.moveForward()).then(result=>{
           if(result?.completed)moveDone=true;
           else failed=result?.reason||"no safe position ahead of Shion";
           whenReady();
         }).catch(error=>{failed=error?.message||"walk failed";whenReady();});
       });
     });
   });
 }
 function scoutAhead(){
   if(!manifestation?.prepareLeft||!manifestation?.moveForward||!manifestation?.faceFront){
     recover("map actor service unavailable");return;
   }
   // Shiopon moves voluntarily after Shion explicitly warns him not to.
   // The invaded outline erupts while Shiopon approaches the danger.
   abyss?.setPhase?.("surge");
   Promise.resolve(manifestation.prepareLeft()).then(prepared=>{
     if(story!=="intro"||!owned||done)return;
     if(!prepared?.completed){recover(prepared?.reason||"scouting route blocked");return;}
     abyss?.setPhase?.("engulfed");
     // On arrival, keep eyes on the child, not the empty walkway.
     window.TarotStage?.perform?.({type:"face",actor:"shiopon",target:CARITAS_GAZE});
     saySequence(SCOUT_REPORT,deployTarot);
   }).catch(error=>recover(error?.message||"scouting walk failed"));
 }
 saySequence(attempts>0?INTRO.slice(-1):INTRO,()=>{
   saySequence(SCOUT_REQUEST,scoutAhead);
 });
}
function setText(el,value){el.textContent=String(value);}
// Browser-only word boundary hints preserve authored text and accessibility.
function setPhraseText(el,value){
 setText(el,value);
 if(!tactical||!("innerHTML" in el)||typeof Intl==="undefined"||typeof Intl.Segmenter!=="function")return;
 try{
  const fragment=document.createDocumentFragment();
  // Keep especially fragile conjugations together; segmentation alone may
  // separate auxiliary verbs such as 言え/ない or 向け/る.
  for(const chunk of String(value).split(/(向ける|言えない|代わりに)/gu)){
   if(!chunk)continue;
   if(/^(向ける|言えない|代わりに)$/u.test(chunk)){
    const nowrap=document.createElement("span");nowrap.className="cb-ja-unbreakable";
    nowrap.textContent=chunk;fragment.appendChild(nowrap);
    fragment.appendChild(document.createElement("wbr"));
    continue;
   }
   for(const {segment,isWordLike} of new Intl.Segmenter("ja",{granularity:"word"}).segment(chunk)){
    fragment.appendChild(document.createTextNode(segment));
    if(isWordLike)fragment.appendChild(document.createElement("wbr"));
   }
  }
  el.replaceChildren(fragment);el.classList.add("cb-ja-phrase");
 }catch(_){setText(el,value);}
}
function tacticalChoiceHint(role,word){
 if(role==="COMPASS")return "星獣の言葉と仕草のどこに目を向けるか。読み違えても、次の観察につながる。";
 if(role==="TRIGGER")return word==="忍耐"
  ?"相手のために距離を保つ。待ち続けても、闇はすぐに消えないかもしれない。"
  :"相手へ一歩踏み込む。届くか、警戒を招くかは相手の反応を確かめたい。";
 return {希望:"未来を伝える。今の相手にはまだ遠い言葉かもしれない。",
  癒し:"自分の怖さを打ち明ける。相手が受け取れるかは分からない。",
  願い:"相手に尋ねて答えを待つ。声を出す余裕があるだろうか。"}[word]||"";
}
function tacticalForecast(p){
 if(!p)return "星獣の様子を思い出し、三枚の言葉を組み立てよう。";
 return (p.approach==="reach"?"一歩近づく働きかけ":"距離を保つ働きかけ")+"。結果は、言葉を届けた後の星獣の反応で確かめよう。";
}
function renderWritingIntent(){
 if(!tactical)return;
 const text=(ui.aiInput.value||"").trim();
 if(!text){setText(ui.writingIntent,"言葉を入力すると、受け取った行動をここで確認できます。");return;}
 const override=ui.writingSelect?.value||"auto";
 const proposed=C.fromText(battle,text,{approach:override});
 const action=proposed.words[1]==="勇気"?"一歩近づいて話す":"距離を保って話す";
 setText(ui.writingIntent,"この言葉の行動： "+action+"。意図と違う場合は下で変更できます。");
}
function selectDeliveryMethod(method){
 if(specialLocked()||story!=="battle"||battle.phase!=="read"||committing||dialogueBusy||aiBusy||suspended())return;
 if(method==="write")return;
 deliveryMethod=method;readingOpen=true;aiPanelOpen=method==="write";modalIndex=-1;render();
}
function renderCompletion(reading){
 // The three-card constellation is the tactical SELECT surface. A tapped
 // card opens a picker; the selection fills its slot without another page.
 const active=tactical&&reading&&readingOpen&&deliveryMethod==="select";
 const chosen=battle.words.filter(Boolean).length;
 const ready=active&&chosen===3;
 if(active&&ui.completion.hidden)ui.completion.scrollTop=0;
 ui.completion.hidden=!active;
 root.dataset.readingComplete=String(active);
 root.dataset.readingReady=String(ready);
 if(!readingOpen)summaryEditing=false;
 if(!active)return;
 setText(ui.completionSubtitle,ready
  ?"3枚の読みが揃ったよ。言葉を確認して届けよう。"
  :"カードをタップして意味を選ぼう　"+chosen+"/3");
 ui.completionCards.replaceChildren();
 const questions=["何に目を向ける？","どう働きかける？","どう届ける？"];
 const roles=["コンパス","トリガー","ルート"];
 const firstPending=battle.words.findIndex(word=>!word);
 for(let i=0;i<3;i++){
  const card=battle.cards[i],chosenWord=battle.words[i];
  const item=newEl("button","cb-completion-card");item.type="button";
  item.dataset.selected=String(!!chosenWord);
  if(i===firstPending)item.dataset.next="true";
  item.setAttribute("aria-label",roles[i]+"。"+(chosenWord?C.READING_OPTIONS[chosenWord].title+"。タップして変更":"未選択。タップして意味を選ぶ"));
  const image=newEl("img");image.src=CARD_IMAGES[card.name];image.alt=card.name+"のタロットカード";image.draggable=false;
  item.append(newEl("strong","cb-completion-role",roles[i]),newEl("span","cb-completion-question",questions[i]),image,newEl("span","cb-completion-choice",chosenWord?C.READING_OPTIONS[chosenWord].title:"タップして選ぶ"));
  item.addEventListener("click",()=>openCard(i));
  ui.completionCards.append(item);
 }
 ui.completionMessage.hidden=!ready;
 ui.completionForecast.hidden=!ready;
 ui.completionSend.hidden=!ready;
 ui.completionSend.disabled=!ready||aiBusy||dialogueBusy||committing;
 ui.completionEdit.hidden=true; // Tap the filled card to edit directly.
 if(!ready){ui.completionWords.replaceChildren();setText(ui.completionForecast,"");return;}
 ui.completionWords.replaceChildren();
 for(const line of readingPagesForCurrent(battle))ui.completionWords.append(newEl("p","",line));
 setText(ui.completionForecast,tacticalForecast(C.predict(battle)));
}
function render(){
 renderCaritas();
 const s=battle,visible=getBattleView(),reading=story==="battle"&&s.phase==="read"&&!dialogueBusy&&!committing&&!specialLocked();
 renderCompletion(reading);
 const finisher=story==="battle"&&s.phase==="finisher"&&!dialogueBusy&&!committing&&!aiBusy&&!specialLocked();
 root.dataset.rules=tactical?C.RULES:"legacy";
 root.dataset.readingOpen=String(readingOpen&&reading&&!committing);
 // Display-only state: mode controls a full-viewport tarot surface, not the battle engine.
 root.dataset.readingMode=readingOpen&&reading&&deliveryMethod==="select"?"select":"none";
 const writingScreen=readingOpen&&reading&&deliveryMethod==="write";
 root.dataset.writingScreen=String(writingScreen);
 ui.writingOverlay.hidden=!writingScreen;
 ui.readingIntro.hidden=true; // Entry stays in the lower controls, never over the actors.
 ui.commandPrompt.hidden=!(reading&&!readingOpen);
 ui.controls.hidden=false;
 cardBox.hidden=!(readingOpen&&reading)||tactical&&finisher;
 if(story==="battle"&&s.phase==="finisher")ui.controls.hidden=false;
 const displayedDark=visible.dark;
 const displayedMood=C.stateFor(displayedDark);
 root.style.setProperty?.('--cb-field-corruption',String(displayedDark/100));
 setText(ui.enemyName,caritasDisplayName());ui.beast.alt=caritasDisplayName();
 root.setAttribute("aria-label",caritasDisplayName()+" 心象共鳴");
 setText(ui.res,visible.resonance+"/100");setText(ui.dark,displayedDark+"%");setText(ui.hp,visible.hp+"/100");
 if(lastPresentedResonance!==null&&visible.resonance>lastPresentedResonance){
  setText(ui.gainFloat,"共鳴 ＋"+(visible.resonance-lastPresentedResonance));root.dataset.gainPulse="true";
  clearTimeout(gainPulseTimer);gainPulseTimer=setTimeout(()=>{root.dataset.gainPulse="false";},RESONANCE_UI.gainPulseMs);
 }
 lastPresentedResonance=visible.resonance;
 const writtenReward=s.lastWrittenReward;
 setText(ui.resMood,writtenReward&&s.aiInsightTurn===s.turn
  ?"星響：＋"+(writtenReward.bonus+writtenReward.insight)+"（言葉"+writtenReward.bonus+"／理解"+writtenReward.insight+"）"
  :visible.resonance===100?"星響：満ちた":visible.resonance>=70?"星響：共鳴が深まる":visible.resonance>=30?"星響：光が届き始めた":"星響：声を待っている");
 setText(ui.mood,"心象："+C.STATES[displayedMood]);
 if(tactical){
  const obs=C.observation(visible);
  setPhraseText(ui.observation,obs.clue);setPhraseText(ui.tarotObservation,obs.clue);setPhraseText(ui.writingObservation,obs.clue);
  setText(ui.resMood,visible.resonance===100&&visible.dark>25?"共鳴MAX！ 闇侵蝕25%以下で解放":visible.phase==="finisher"?"共鳴解放：最後の闇を解く":"月で観察 → 力で働きかけ → 星で届ける");
  setText(ui.commandPrompt,"届け方を選ぶ");
   setText(ui.goal,"闇を払え");
   setText(ui.goalDetail,"共鳴をMAXにして、想いを伝えるんだ。");
  ui.triangle.replaceChildren();
  for(let i=0;i<3;i++){const node=newEl("span","cb-tactical-node");node.append(newEl("small","",["月＝観察","力＝働きかけ","星＝届け方"][i]),newEl("strong","",s.words[i]?C.READING_OPTIONS[s.words[i]].title:"未選択"));ui.triangle.append(node);}
  renderWritingIntent();
 }
 ui.resBar.style.width=visible.resonance+"%";ui.darkBar.style.width=displayedDark+"%";ui.hpBar.style.width=visible.hp+"%";
 root.dataset.mood=displayedMood;
 const p=C.predict(s),idx=C.stateFor(s.dark)==="closed"?0:C.stateFor(s.dark)==="storm"?1:2;
 if(tactical)setText(ui.tacticalPreview,tacticalForecast(p));
 const chosenCount=s.words.filter(Boolean).length;
 const selectingTarot=reading&&readingOpen&&deliveryMethod==="select";
 ui.goal.hidden=!tactical||!(reading&&!readingOpen);
 ui.goalDetail.hidden=!tactical||!(reading&&!readingOpen);
 ui.tacticalPreview.hidden=!tactical||!selectingTarot||chosenCount!==3;
 ui.tarotHeader.hidden=!selectingTarot;
 // A compact, read-only assembled interpretation prevents repeated card
 // reopenings just to remember the player's own choices. Nothing is saved.
 ui.tarotReview.hidden=!selectingTarot||chosenCount===0;
 ui.tarotReview.replaceChildren();
 if(selectingTarot&&chosenCount>0){
  for(let i=0;i<3;i++){
   const item=newEl("div","cb-tarot-review-item");
   item.dataset.complete=String(!!s.words[i]);
   item.append(newEl("span","cb-tarot-review-role",(tactical?["観察","働きかけ","届け方"]:["現在地","行動","届け方"])[i]),
    newEl("strong","cb-tarot-review-word",s.words[i]?C.READING_OPTIONS[s.words[i]].title:"未選択"));
   ui.tarotReview.append(item);
  }
 }
 setText(ui.tarotMood,"現在の心象："+C.STATES[C.stateFor(s.dark)]);
 setText(ui.tarotProgress,"解釈 "+chosenCount+"/3　"+(chosenCount===3?"3枚の言葉が揃いました":tactical&&chosenCount===0?"まず月のカードをタップ":"カードをタップして意味を選ぶ"));
 root.dataset.cardsReady=String(chosenCount===3);
 root.dataset.finisher=String(finisher);
 ui.slots.replaceChildren();
 for(let i=0;i<3;i++){
  const card=s.cards[i],slot=newEl("div","cb-reading-slot");
  slot.dataset.complete=String(!!s.words[i]);
  slot.append(newEl("span","cb-slot-role",(tactical?["観察","働きかけ","届け方"]:["現在地","行動","届け方"])[i]),
   newEl("strong","cb-slot-value",s.words[i]?C.READING_OPTIONS[s.words[i]].title:card.name+" を選ぶ"));
  ui.slots.append(slot);
  if(i<2)ui.slots.append(newEl("span","cb-slot-arrow","→"));
 }
 setText(ui.wayHint,"書けなくても大丈夫。どちらの方法でも届けられます。");
 setText(ui.selectionReason,"解釈 "+chosenCount+"/3　"+(chosenCount===3?"3枚の言葉が揃いました":"カードをタップして意味を選ぶ"));
 if(tactical){
  ui.speech.style.display="none";
  setPhraseText(ui.clue,C.observation(visible).clue);
 }else{setText(ui.speech,C.STAGES[idx].speech);setText(ui.clue,caritasDisplayText(C.STAGES[idx].clue));}
 cardBox.replaceChildren();
 for(let i=0;i<s.cards.length;i++){
  const card=s.cards[i],section=newEl("section","cb-card");
  section.append(newEl("div","cb-role",(tactical?{COMPASS:"月＝観察",TRIGGER:"力＝働きかけ",ROUTE:"星＝届け方"}:{COMPASS:"現在地",TRIGGER:"行動",ROUTE:"届け方"})[card.role]));
  const btn=newEl("button","cb-card-button");btn.type="button";btn.disabled=!reading||!readingOpen;
  btn.setAttribute("aria-label",card.name+(deliveryMethod==="write"?"を拡大して見る":s.words[i]?"・"+C.READING_OPTIONS[s.words[i]].title+"を選択済み。変更する":"を開いて意味を選ぶ"));
  btn.setAttribute("aria-pressed",String(!!s.words[i]));
  const cardState=s.words[i]?"selected":viewedReadingCards.has(i)?"read":"unread";
  section.dataset.cardState=cardState;btn.dataset.cardState=cardState;
  if(tactical&&selectingTarot&&chosenCount===0&&i===0&&!viewedReadingCards.has(0))btn.classList.add("cb-first-card-pulse");
  const art=newEl("div","cb-card-art"),image=newEl("img","cb-card-image");
  image.src=CARD_IMAGES[card.name]||"";image.alt=card.name+"のタロットカード";
  image.loading="eager";image.decoding="async";art.append(image);btn.append(art);
  btn.addEventListener("click",()=>openCard(i));
  section.append(btn,newEl("div","cb-chosen",deliveryMethod==="write"?"タップで拡大":s.words[i]?"✓ "+C.READING_OPTIONS[s.words[i]].title:viewedReadingCards.has(i)?"もう一度選ぶ":"意味を選ぶ"));
  cardBox.append(section);
 }
 if(p&&!tactical){
  const darkLabel=p.darkBucket==="大きく"?"大きく減少":p.darkBucket==="通常"?"減少":p.darkBucket==="わずかに"?"わずかに減少":"変化なし";
  const resLabel=p.resBucket==="大きく"?"大きく上昇":p.resBucket==="通常"?"上昇":p.resBucket==="わずかに"?"わずかに上昇":"変化なし";
  setText(ui.preview,p.dark===s.dark?"闇：解放":"闇："+darkLabel+"（"+p.dark+"）");
  setText(ui.tactic,"月 "+p.power+" × 力 "+p.force.toFixed(2)+" ／ 星 貫通"+Math.round(100*p.penetration)+"%　"+(s.resonance+p.resonance===100?"共鳴MAX":"共鳴＋"+p.resonance)+"　"+(!p.hasCounter?"反撃なし":"反撃−"+p.damage));
 }else{
  setText(ui.preview,"三枚の解釈を組み立てよう");setText(ui.tactic,"月 → 力 → 星の順に選ぶ");
 }
 if(ui.aiInput){
  ui.aiInput.disabled=!reading||aiBusy||s.aiInsightTurn===s.turn;
  ui.aiSend.disabled=!reading||deliveryMethod!=="write"||aiBusy||aiCalls>=AI_CALL_LIMIT||Date.now()<aiRetryAt||s.aiInsightTurn===s.turn||!(ui.aiInput.value||"").trim();
  ui.aiSend.textContent=s.aiInsightTurn===s.turn?"このターンは送信済（残り"+(AI_CALL_LIMIT-aiCalls)+"回）":aiBusy?"送信中":aiCalls>=AI_CALL_LIMIT?"この戦闘では3回送信済み":Date.now()<aiRetryAt?"再接続まで少しお待ちください":aiRetryVisible?"もう一度届ける":"この言葉を届ける（残り"+(AI_CALL_LIMIT-aiCalls)+"回）";
  ui.aiWait.hidden=!aiBusy;
  ui.aiBody.hidden=deliveryMethod!=="write";
  root.dataset.writingOpen=String(deliveryMethod==="write"&&readingOpen&&reading);
  ui.writingHint.textContent=s.aiInsightTurn===s.turn?"このターンの言葉は届いています。":"ひと言でも大丈夫。長さや上手さで基本報酬は変わりません。";
  ui.writingReward.textContent=s.aiInsightTurn===s.turn?"次のターンでは、残りの送信回数を使えます。":"心の理解による追加共鳴は最大＋12（上限100）。";
  setText(ui.writtenBadge,s.aiInsightTurn===s.turn?"このターン受取済":("共鳴 +"+Math.min(firstWrittenDelivered?RESONANCE_UI.writtenLater:RESONANCE_UI.writtenFirst,Math.max(0,100-s.resonance))));
  setText(ui.writingBonus,ui.writtenBadge.textContent);
  setText(ui.writingMood,caritasDisplayName()+"の心象："+C.STATES[C.stateFor(s.dark)]);
  setText(ui.writingCount,(ui.aiInput.value||"").length+" / 700文字");
  setText(ui.readBadge,p?("共鳴 +"+p.resonance):"3枚選択");
  if(tactical){
   ui.aiInput.disabled=!reading||aiBusy;
   if(ui.writingSelect)ui.writingSelect.disabled=!reading||aiBusy||committing;
   ui.aiSend.disabled=!reading||deliveryMethod!=="write"||aiBusy||aiCalls>=AI_CALL_LIMIT||Date.now()<aiRetryAt||!(ui.aiInput.value||"").trim();
   ui.aiSend.textContent=aiBusy?"返答を待っています…":aiCalls>=AI_CALL_LIMIT?"この戦闘では3回送信済み":"この言葉を届ける（残り"+(AI_CALL_LIMIT-aiCalls)+"回）";
   setText(ui.writingHint,"文章だけで一手進みます。曖昧な言葉は「支える」として扱います。");
   setText(ui.writingReward,"例：声が届くなら、一緒に一歩踏み出そう。固定の共鳴ボーナスはありません。");
   setText(ui.writtenBadge,"文章で一手");setText(ui.writingBonus,"選択式と同じ行動・消耗");
   setText(ui.readBadge,"カード3枚を選ぶ");
  }
  ui.aiToggle.setAttribute("aria-expanded",String(deliveryMethod==="write"));
  ui.aiToggle.disabled=!reading||aiBusy||committing;
  ui.aiToggle.hidden=true;ui.aiToggle.setAttribute("aria-pressed",String(deliveryMethod==="write"));
  setText(ui.aiToggleLabel,"自分の言葉で届ける");
  ui.aiPanel.hidden=!(reading&&readingOpen&&deliveryMethod==="write");
 }
 setText(ui.readLabel,"選んで届ける");
 ui.read.setAttribute("aria-pressed",String(deliveryMethod==="select"));
 ui.wayHint.hidden=true;ui.slots.hidden=true;
 ui.selectionReason.hidden=true;
  ui.selectSend.hidden=!(reading&&readingOpen&&deliveryMethod==="select");
  ui.selectSend.disabled=!(reading&&readingOpen&&deliveryMethod==="select"&&chosenCount===3&&!!p)||aiBusy||dialogueBusy||committing;
  // Keep the primary button in one fixed place. Its own label communicates
  // progress; the separate gold progress banner is no longer needed.
  setText(ui.selectSend,chosenCount===3?(tactical?"読みを確認する":"この言葉を届ける"):tactical?"解釈を選択中 "+chosenCount+"/3":"あと"+(3-chosenCount)+"つ、解釈を選ぶ");
 ui.methods.hidden=!reading;ui.line.hidden=tactical||!(reading&&deliveryMethod==="select"&&readingOpen);
 ui.actions.hidden=!finisher;
 setText(ui.skillHint,"共鳴が満ちると解放");
 ui.skillHint.hidden=finisher;
 if(finisher)ui.skill.classList.add("cb-skill-ready");else ui.skill.classList.remove("cb-skill-ready");
 ui.read.disabled=!reading||aiBusy||committing;
 ui.skill.disabled=!finisher||!C.canSkill(s);
 // Keep the button the only CTA, but identify the technique the player's
 // readings have called forth inside its own accessible/visual subtitle.
 const finisherReading=tactical&&finisher?C.finisherTechnique(s):null;
 const finisherTech=finisherReading?TECHNIQUES[finisherReading.cardId]:null;
 ui.skill.dataset.techniqueName=finisherTech?finisherTech.title:"";
 ui.skill.dataset.techniqueCard=finisherReading?.cardId||"";
 ui.skill.setAttribute("aria-label",finisherTech
  ?"共鳴解放。"+finisherTech.title+"。"+finisherReading.reason+"。タップして発動。":"共鳴解放");
 ui.finisher.hidden=true; // MAX is already in the fixed meter and the enabled skill button.
 if(!ui.finisher.hidden)setText(ui.finisher,"共鳴MAX　共鳴解放が可能になりました");
 // Show a single short toast instead of an overlay that obscures the card row.
 ui.guide.hidden=true;
 ui.finale.hidden=true;
 const show=modalIndex>=0&&reading&&readingOpen;
 ui.modal.hidden=!show;
 if(show){
  const card=s.cards[modalIndex];
  const visibleWords=tactical?C.optionsFor(card):card.words;
  ui.modalTitle.textContent=card.name+" — "+({COMPASS:"いま、自分はどこに立っている？",TRIGGER:"そこから、どんな行動を選ぶ？",ROUTE:"相手へ、どう届ける？"})[card.role];
  if(tactical)ui.modalTitle.textContent=({COMPASS:"コンパス｜何に目を向ける？",TRIGGER:"トリガー｜どう働きかける？",ROUTE:"ルート｜どう届ける？"})[card.role];
   ui.modalHint.hidden=!tactical||viewedReadingCards.size>1;
   if(!ui.modalHint.hidden)setText(ui.modalHint,card.role==="TRIGGER"?"ヒント：距離を保って支えるか、踏み込むか。星獣の様子を見て決めよう。":"ヒント：星獣の心象を手がかりに、一手を選ぼう。");
  ui.modalImage.src=CARD_IMAGES[card.name]||"";
  ui.modalImage.alt=card.name+"のタロットカード";
  ui.modalWords.replaceChildren();
  ui.modalWords.hidden=false;
  setPhraseText(ui.modalSelected,s.words[modalIndex]
   ?"選択中："+C.READING_OPTIONS[s.words[modalIndex]].title
   :deliveryMethod==="write"?"カードの意味を参考にできます":tactical?"星獣の言葉と仕草から読み取ろう":"3つの解釈から選んでください");
  ui.modalNav.hidden=tactical&&deliveryMethod==="select";
  ui.modalImage.hidden=tactical&&deliveryMethod==="select";
  ui.modalPage.hidden=tactical&&deliveryMethod==="select";
  ui.modalPrev.hidden=false;ui.modalNext.hidden=false;
  setPhraseText(ui.modalMood,caritasDisplayName()+"の心象："+C.STATES[C.stateFor(s.dark)]);
  setText(ui.modalPage,(modalIndex+1)+" / "+s.cards.length);
  if(deliveryMethod==="write"){
   for(const word of visibleWords){
    const option=C.READING_OPTIONS[word];
    const reference=newEl("div","cb-modal-reference");
    const description=newEl("span","cb-modal-word-desc");setPhraseText(description,option.text);
    reference.append(newEl("strong","cb-modal-word-title",option.title),description);
    ui.modalWords.append(reference);
   }
   return;
  }
  for(const word of visibleWords){
   const option=C.READING_OPTIONS[word];
   const btn=newEl("button","cb-modal-word");btn.type="button";
   const description=newEl("span","cb-modal-word-desc");setPhraseText(description,option.text);
   btn.append(newEl("strong","cb-modal-word-title",option.title),description);
   if(tactical){
    const impact=tacticalChoiceHint(card.role,word);
    if(impact)btn.append(newEl("span","cb-modal-impact",impact));
   }
   btn.setAttribute("aria-label",option.title);
   btn.setAttribute("aria-pressed",String(s.words[modalIndex]===word));
   btn.addEventListener("click",()=>choose(modalIndex,word));
   ui.modalWords.append(btn);
  }
 }
}
function openCard(i){
 if(specialLocked())return;
 if(story!=="battle"||battle.phase!=="read"||!readingOpen||dialogueBusy||aiBusy||committing||suspended())return;
 modalReturnFocus=document.activeElement;once=true;viewedReadingCards.add(i);ui.guide.hidden=true;modalIndex=i;render();
 ui.modalWords.scrollTop=0; // Do not inherit scrolling from the previously opened card.
 (deliveryMethod==="write"?ui.modalClose:ui.modalWords.querySelector(".cb-modal-word"))?.focus?.({preventScroll:true});
}
function closeCard(){
 if(specialLocked())return;if(modalIndex<0)return;const previous=modalIndex;modalIndex=-1;render();
 if(tactical&&deliveryMethod==="select")ui.completionCards.children[previous]?.focus?.({preventScroll:true});
 else if(modalReturnFocus?.isConnected)modalReturnFocus.focus({preventScroll:true});modalReturnFocus=null;}
function moveViewedCard(step){
 if(modalIndex<0||story!=="battle"||battle.phase!=="read"||dialogueBusy||committing||specialLocked())return;
 modalIndex=(modalIndex+step+battle.cards.length)%battle.cards.length;viewedReadingCards.add(modalIndex);render();
 ui.modalWords.scrollTop=0;
}
function choose(index,word){
 if(specialLocked())return;
 if(modalIndex!==index||story!=="battle"||dialogueBusy||committing||suspended()||battle.phase!=="read")return;
 if(!once){once=true;try{if(onceKey)sessionStorage.setItem(onceKey,"1");}catch(_){}}
 summaryEditing=false;
 battle=C.select(battle,index,word);modalIndex=-1;render();
 if(tactical&&deliveryMethod==="select"&&!ui.completion.hidden){const next=battle.words.findIndex(value=>!value);ui.completionCards.children[next<0?index:next]?.focus?.({preventScroll:true});}
}
function toast(message){
 clearTimeout(toastTimer);ui.toast.textContent=message;ui.toast.hidden=false;
 toastTimer=setTimeout(()=>{ui.toast.hidden=true;},2100);
}
async function sendAiReading(){
 if(specialLocked())return;
 if(suspended()||!readingOpen||deliveryMethod!=="write"||aiBusy||committing||dialogueBusy||story!=="battle"||battle.phase!=="read"||battle.aiInsightTurn===battle.turn||modalIndex>=0)return;
 if(aiCalls>=AI_CALL_LIMIT){toast("この戦闘のAI読み取りは3回までです");return;}
 const reading=(ui.aiInput.value||"").trim();
 const intendedApproach=tactical?(ui.writingSelect?.value||"auto"):"auto";
 if(!reading||reading.length>700){toast("ひと言から700文字までで入力してね");return;}
 if(Date.now()<aiRetryAt){toast("AIの再接続には少し時間をあけてください");return;}
 if(reading!==aiPendingText){aiPendingRequest=globalThis.crypto?.randomUUID?.()||String(Date.now())+"-"+aiSessionId;aiPendingText=reading;}
 const requestTurn=battle.turn;
 if(ui.camera)ui.aiInput.blur(); // Close the keyboard before the one reaction pan.
 aiRetryVisible=false;aiBusy=true;render();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const configured=null;
  if(typeof configured!=="string"||!/^https:\/\/[^\s]+$/.test(configured))throw Error("AI接続先が未設定です");
  const endpoint=configured;
  const response=await fetch(endpoint,{method:"POST",signal:controller.signal,
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({reading,turn:tactical?["closed","storm","wavering"].indexOf(C.stateFor(battle.dark)):Math.min(2,Math.max(0,battle.turn)),sessionId:aiSessionId,requestId:aiPendingRequest})});
  if(!response.ok){
   const detail=await response.json().catch(()=>({}));
   const code=typeof detail.error==="string"?detail.error:"";
   const messages={
    ai_upstream_quota:"Gemini側の利用上限に達しています。",
    ai_model_unavailable:"指定されたAIモデルは現在利用できません。",
    ai_upstream_auth:"Gemini APIキーの権限を確認する必要があります。",
    ai_empty_response:"AIの返答が空でした。",
    ai_invalid_json:"AIの返答を読み取れませんでした。",
    ai_unavailable:"AIの応答を取得できませんでした。",
    ai_invalid_response:"AIの返答形式に問題が発生しました。",
    ai_temporarily_disabled:"現在AI機能を停止しています。",
    ai_not_configured:"AIのサーバー設定が完了していません。",
    origin_denied:"ゲームの接続元が許可されていません。"
   };
   const message=response.status===429?"AIの利用が集中しています。":messages[code]||(response.status===401||response.status===403?"AIへのアクセスが拒否されました。":"AIに接続できませんでした。");
   aiRetryVisible=true;
   ui.aiResult.textContent=message+" ゲージと利用回数は変わりません。再送できます。カードの読みも続けられます。";
   aiRetryAt=Date.now()+8000;
   setTimeout(()=>{if(root&&!root.hidden)render();},8100);
   return;
  }
  const data=await response.json();
  if(typeof data.shion!=="string"||!data.shion.trim()||typeof data.caritas!=="string"||!data.caritas.trim())throw Error("応答が不正です");
  // Only the same unresolved battle turn is allowed to receive the dialogue/bonus.
  if(specialLocked()||story!=="battle"||battle.phase!=="read"||battle.turn!==requestTurn)return;
  const before=battle;
  if(tactical){deliverTacticalWritten(before,reading,data,intendedApproach);return;}
  ui.aiInput.blur(); // Dismiss the keyboard before the unchanged shared dialogue.
  aiPanelOpen=false;ui.aiResult.textContent="";
  committing=true;
  // No reward, first-use receipt or API allowance is consumed until words are delivered.
  saySequence([["シオン",data.shion],["カリタス",data.caritas]],()=>{
   if(story!=="battle"||battle!==before){committing=false;render();return;}
   battle=C.applyWrittenReading(before,Array.isArray(data.understandingIds)?data.understandingIds:[],!firstWrittenDelivered);
   if(battle===before){committing=false;render();return;}
   const pendingBattle=battle;battle=before;
   const completeDelivery=()=>{
   battle=record.battle;firstWrittenDelivered=record.firstWrittenDelivered;aiCalls=record.aiCalls;
   const gain=battle.resonance-before.resonance,relief=before.dark-battle.dark;
   aiLastState=null;aiPendingRequest=null;aiPendingText="";aiRetryVisible=false;
   ui.aiInput.value="";
   // Shion has already delivered the player's thought through dialogue.
   // Do not echo the raw text afterward; the encounter light and confirmed
   // resonance delta are the only feedback. Keep all commit/timing semantics.
   visualBattle=before;readingOpen=false;
   stage("written-light",1400,()=>{
    visualBattle=null;committing=false;story="battle";root.dataset.phase="battle";
    render();
    const reward=battle.lastWrittenReward;
    toast("言葉が届いた　共鳴＋"+gain+"（言葉＋"+reward.bonus+"／理解＋"+reward.insight+"）"+(relief>0?"　闇−"+relief:"")+(battle.phase==="finisher"?"　共鳴解放が使えます":""));
   });
   };
   persist({...record,battle:pendingBattle,firstWrittenDelivered:true,aiCalls:aiCalls+1,aiConfirmedCalls:aiCalls+1},completeDelivery);
  },"written");
  render();
 }catch(error){
  aiRetryVisible=true;
  ui.aiResult.textContent="通信できません。文章・ゲージ・AI利用回数は保持しています。再送できます。 "+(error.name==="AbortError"?"応答が時間切れになりました。":error.message);
  aiRetryAt=Date.now()+8000;
  setTimeout(()=>{if(root&&!root.hidden)render();},8100);
 }
 finally{clearTimeout(timer);aiBusy=false;render();}
}
function deliverTacticalWritten(before,reading,data,intendedApproach="auto"){
 const selected=C.fromText(before,reading,{approach:intendedApproach}),p=C.predict(selected);
 if(!p)return;
 ui.aiInput.blur();aiPanelOpen=false;ui.aiResult.textContent="";
 committing=true;readingOpen=false;
 saySequence([["シオン",data.shion]],()=>{
  if(story!=="battle"||battle!==before){committing=false;render();return;}
  const next=C.read(selected);
  persist({...record,battle:next,firstWrittenDelivered:true,aiCalls:aiCalls+1,aiConfirmedCalls:aiCalls+1},()=>{
   battle=record.battle;aiCalls=record.aiCalls;firstWrittenDelivered=true;
   ui.aiInput.value="";if(ui.writingSelect)ui.writingSelect.value="auto";aiPendingRequest=null;aiPendingText="";aiRetryVisible=false;
   visualBattle=before;
   // The deployed legacy API does not know tactical observations. Use its
   // Shion paraphrase, but keep the beast's state/response authored and consistent.
   playReadingImpact(p.dark>0,()=>applyOutcome(selected,next,p,{writtenShion:data.shion}));
  });
 },"written");
 render();
}
function perform(kind){
 if(specialLocked())return;
 if(story!=="battle"||dialogueBusy||aiBusy||committing||suspended()||modalIndex>=0)return;
 if(battle.phase==="finisher"&&kind==="skill"){
  openSpecialSelection();return;
 }
 if(kind!=="read"||battle.phase!=="read"||!readingOpen)return;
 const previous=battle,p=C.predict(previous);
 if(!p)return;
 // Dialogue MUST complete before the battle model is mutated or any hit occurs.
 // The selected three full meanings become one Shion reading in the main shared
 // dialogue UI (three short pages, never duplicated keyword recitation).
 committing=true;modalIndex=-1;readingOpen=false;render();
 const pages=readingPagesForCurrent(previous).map(line=>["シオン",line]);
 if(pages.length!==3){committing=false;readingOpen=true;render();return;}
 readingStepPending=tactical&&previous.words[1]==="勇気";
 root.dataset.readingStep="false";
 saySequence(pages,()=>{
   if(story!=="battle"||battle.turn!==previous.turn)return;
   const next=C.read(previous);
   persist({...record,battle:next},()=>{battle=record.battle; // One committed attack, never replayed after reload.
   visualBattle=previous;
   playReadingImpact(p.dark>0,()=>applyOutcome(previous,next,p));
   });
 });
}
function applyOutcome(previous,next,p,{writtenShion=null}={}){
 battle=next;visualBattle={...next,hp:previous.hp};story="battle";root.dataset.phase="battle";readingOpen=false;
 // Show the impact and both meters BEFORE Caritas reacts. Counterattack follows.
 render();
 if(!tactical)toast("闇−"+p.dark+"　共鳴＋"+p.resonance);
 const reply=C.reaction(previous,p,{writtenShion});
 root.dataset.beastResponse=tactical&&p.state==="wavering"?(previous.words[1]==="勇気"?"reach":"support"):"none";
 const replyLines=[["カリタス",reply]];
 const deliverReply=()=>saySequence(replyLines,()=>{
   // Let Caritas answer before showing numerical feedback.
   if(tactical)toast(p.explanation+"　闇−"+p.dark+"／共鳴＋"+p.resonance);
   if(p.hasCounter&&p.damage>0){
     root.dataset.counter="normal";root.dataset.ward="false";
     setText(ui.enemyCall,tactical?"アビスの圧力！":caritasDisplayName()+"の反撃！");
     setText(ui.enemyDamage,tactical?"共鳴維持力 −"+p.damage:"シオリエル HP −"+p.damage);
     stage("enemy-turn",1050,finalizeTurn);
   }else finalizeTurn();
 },tactical?("pose:"+p.pose):previous.words[2]);
 // A question needs a beat of silence before the star beast answers.
 if(tactical&&previous.words[2]==="願い")setTimeout(deliverReply,380);
 else deliverReply();
}
function finalizeTurn(){
 visualBattle=null;story="battle";root.dataset.phase="battle";
 root.dataset.readingStep="false";root.dataset.beastResponse="none";
 if(battle.phase==="defeat"){beginRetreat();return;}
 if(battle.phase==="ending"){beginEnding();return;}
 committing=false;readingOpen=false;deliveryMethod=null;aiPanelOpen=false;checkpoint();render();
 playHeartVoiceOnce();
}
function beginRetreat(){
 if(story==="retreat"||story==="returning")return;
 window.dispatchEvent(new Event("tarot-breaker:hoshisuna-battle-stop"));
 committing=true;modalIndex=-1;story="retreat";root.dataset.phase="retreat";render();
 saySequence([["シオン","……これ以上は危険だ。一度撤退だ、シオリエル！"],
  ["シオリエル","……承知した、シオン。"]],()=>{
   window.TarotHoshisunaManifestation?.clear?.();
   stage("returning",900,finishRetreat);
 });
}
function finishRetreat(){
 clearCheckpoint(()=>{
 clearTimeout(cinematicTimer);cinematicCallback=null;clearTimeout(toastTimer);
 window.TarotHoshisunaManifestation?.clear?.();
 window.TarotHoshisunaAbyss?.setPhase?.("edge");
 dialogue?.hide();root.hidden=true;ui.modal.hidden=true;
 battle=C.newGame();visualBattle=null;modalIndex=-1;committing=false;deliveryMethod=null;aiPanelOpen=false;
 story="idle";busy=false;armed=false;noticed=true;unlock();
 // Re-offer the *inspection choice* shortly after withdrawal, never auto-restart battle.
 setTimeout(()=>{
   if(story!=="idle"||done)return;
   armed=true;
   if(!usesApproachLine){tick();return;}
   // A player who has already walked away must not be pulled back into the
   // choice by the defeat retry timer. The next real northbound crossing
   // remains sufficient to retry.
   const shion=window.TarotStage?.getState?.().actors?.shion;
   const line=window.TarotHoshisunaCollision?.APPROACH_LINE;
   if(sceneReady()&&line&&shion&&shion.y<=line.y+8&&distanceToCaritas()<=REARM_RADIUS)offerAgain(true);
 },1300);
 });
}
function finish(){
 if(done)return;
 if(!record.special.completed){clearCheckpoint(completeMapReturn);return;}
 completeMapReturn();
}
function completeMapReturn(){
 if(done)return;
 if(publicEntry && !publicEntry.rescued){
  let saved=false;
  try{saved=publicEntry.saveRescue();}catch(_){}
  if(!saved){root.hidden=false;showSaveProblem("救済の記録を保存できません。",completeMapReturn);return;}
 }
 // Clear canvas actor and hostile miasma before exposing the world map.
 window.TarotHoshisunaManifestation?.clear?.();
 window.TarotHoshisunaAbyss?.setPhase?.("cleared");
 done=true;story="complete";root.hidden=true;dialogue?.hide();
 clearTimeout(toastTimer);clearTimeout(cinematicTimer);cinematicCallback=null;
 const creature=document.querySelector(".hoshi-caritas");
 if(creature)creature.hidden=true;
 document.body.classList.add("caritas-departed");
 // Only the isolated Starroad footprint changes. Shared navigation is untouched.
 window.TarotHoshisunaCollision?.setActive?.(false);
 busy=false;unlock();
}
function init(){
 const shell=document.getElementById("game-shell");
 if(!shell||!document.getElementById("hoshisuna-caritas"))return;
 if(!window.TarotDialogueUI?.bind){console.error("[Caritas] Shared main dialogue unavailable");return;}
 try{once=!!onceKey&&sessionStorage.getItem(onceKey)==="1";}catch(_){once=false;}
 prompt=newEl("aside");prompt.id="star-gate-interaction-choice";prompt.hidden=true;prompt.setAttribute("aria-label","獣の異変");
 const promptText=newEl("div","",INSPECT_CHOICE);promptText.id="star-gate-interaction-text";
 const options=newEl("div","star-gate-interaction-actions");
 const inspect=newEl("button","","調べる");inspect.type="button";inspect.id="caritas-interaction-inspect";
 const leaveBtn=newEl("button","","離れる");leaveBtn.type="button";
 inspect.addEventListener("click",start);leaveBtn.addEventListener("click",leave);
 options.append(inspect,leaveBtn);prompt.append(promptText,options);shell.appendChild(prompt);
 root=newEl("section");root.id="caritas-event";root.hidden=true;root.dataset.phase="battle";
 root.setAttribute("aria-label","星獣 心象共鳴");
 const frame=newEl("section","cb-frame");const arena=newEl("div","cb-arena");ui.arena=arena;
 arena.append(newEl("div","cb-title","心象共鳴"));
 const enemy=newEl("div","cb-hud enemy");ui.enemyName=newEl("div","cb-hud-name","星獣");enemy.append(ui.enemyName);
 const dr=newEl("div","cb-hud-row");dr.append(newEl("span","","闇侵蝕"),ui.dark=newEl("span","","100%"));
 ui.darkBar=newEl("i");const drb=newEl("div","cb-bar dark");drb.appendChild(ui.darkBar);
 ui.mood=newEl("div","cb-mood","心象：閉ざす");enemy.append(dr,drb,ui.mood);
 const beast=newEl("img","cb-beast");beast.src="./assets/events/hoshisuna/battle/caritas-battle.webp";beast.alt="星獣";ui.beast=beast;
 const veil=newEl("div","cb-abyss");veil.setAttribute("aria-hidden","true");
 for(let i=0;i<5;i++)veil.append(newEl("i"));
 caritasView=window.CaritasBattlePresentation?.createView({root,beast,veil})||null;
 const release=newEl("div","cb-release");ui.release=release;release.setAttribute("aria-hidden","true");
 const angel=newEl("div","cb-angel");
 const hero=newEl("div","cb-hud hero");hero.append(newEl("div","cb-hud-name","シオリエル"));
 const hr=newEl("div","cb-hud-row");hr.append(newEl("span","",tactical?"維持力":"HP"),ui.hp=newEl("span","","100/100"));
 ui.hpBar=newEl("i");const hb=newEl("div","cb-bar hp");hb.appendChild(ui.hpBar);
 const rr=newEl("div","cb-hud-row");rr.append(newEl("span","","共鳴"),ui.res=newEl("span","","0/100"));
 ui.resBar=newEl("i");const rb=newEl("div","cb-bar resonance");rb.appendChild(ui.resBar);
 ui.resMood=newEl("div","cb-res-mood","星響：声を待っている");
 ui.gainFloat=newEl("span","cb-gain-float");ui.gainFloat.setAttribute("aria-live","polite");
 hero.append(hr,hb,rr,rb,ui.resMood,ui.gainFloat);
 const shion=newEl("div","cb-shion-sprite");shion.setAttribute("role","img");shion.setAttribute("aria-label","シオン");
 const counter=newEl("div","cb-enemy-turn");
 ui.enemyCall=newEl("strong","cb-enemy-call");ui.enemyDamage=newEl("span","cb-enemy-damage");
 counter.append(ui.enemyCall,ui.enemyDamage);
 arena.append(beast,veil,release,shion,angel,counter);
 const narr=newEl("div","cb-narration");narr.append(newEl("span","cb-narr-speaker","星の声"));
 ui.speech=newEl("strong");ui.clue=newEl("small");narr.append(ui.speech,ui.clue);
 const ctr=newEl("div","cb-controls");ui.controls=ctr;cardBox=newEl("div","cb-cards");
 ui.commandPrompt=newEl("p","cb-command-prompt","どんな言葉なら、あの子の心に届くだろう。");
  ui.goal=newEl("p","cb-tactical-goal","闇を払え");ui.goal.hidden=!tactical;
 ui.goalDetail=newEl("p","cb-tactical-goal-detail","共鳴をMAXにして、想いを伝えるんだ。");ui.goalDetail.hidden=!tactical;
 ui.observation=newEl("p","cb-tactical-observation");ui.observation.hidden=!tactical;
 ui.tarotObservation=newEl("p","cb-tactical-observation");ui.tarotObservation.hidden=!tactical;
 ui.writingObservation=newEl("p","cb-tactical-observation");ui.writingObservation.hidden=!tactical;
 ui.triangle=newEl("div","cb-tactical-triangle");ui.triangle.hidden=!tactical;ui.triangle.setAttribute("aria-label","月・力・星の働きかけの三角形");
 ui.tacticalPreview=newEl("p","cb-tactical-forecast");ui.tacticalPreview.hidden=!tactical;
 ui.writingIntent=newEl("p","cb-tactical-forecast");ui.writingIntent.hidden=!tactical;ui.writingIntent.setAttribute("role","status");
 // Stage 2: select-mode tarot reading is an independent full-viewport surface.
 // It retains the exact three existing cards, choices and C.select/C.read.
 const tarotHeader=newEl("header","cb-tarot-header");ui.tarotHeader=tarotHeader;tarotHeader.hidden=true;
 const tarotHeading=newEl("div","cb-tarot-heading");
 tarotHeading.append(newEl("strong","cb-tarot-title","心象を読み解く"));
 ui.tarotMood=newEl("span","cb-tarot-mood","現在の心象：閉ざす");
 ui.tarotProgress=newEl("span","cb-tarot-progress","解釈 0/3");
 ui.tarotProgress.setAttribute("role","status");
 ui.tarotProgress.setAttribute("aria-live","polite");
 tarotHeading.append(ui.tarotMood,ui.tarotProgress);
 ui.tarotReview=newEl("div","cb-tarot-review");
 ui.tarotReview.hidden=true;
 ui.tarotReview.setAttribute("aria-label","選んだ言葉の流れ");
 const tarotBack=newEl("button","cb-tarot-back","‹ 戦闘へ戻る");tarotBack.type="button";
 tarotBack.addEventListener("click",()=>{
  if(story!=="battle"||battle.phase!=="read"||dialogueBusy||committing||aiBusy||specialLocked())return;
  modalIndex=-1;readingOpen=false;deliveryMethod=null;aiPanelOpen=false;render();
 });
 tarotHeader.append(tarotBack,tarotHeading,ui.tarotObservation);
 ui.readingIntro=newEl("div","cb-reading-start");
 const introTitle=newEl("strong","cb-reading-start-title","星獣の心象を読み解く");
 const introHint=newEl("p","cb-reading-start-hint","届け方を選んでください。");
 const introButton=newEl("button","cb-reading-start-button","リーディングを始める");introButton.type="button";
 introButton.addEventListener("click",()=>{if(specialLocked()||story!=="battle"||battle.phase!=="read"||committing||dialogueBusy)return;readingOpen=true;render();});
 ui.readingIntro.append(introTitle,introHint,introButton);
 ui.slots=newEl("div","cb-reading-slots");ui.slots.setAttribute("aria-label","カードの読み順：現在地、行動、届け方");
 const line=newEl("div","cb-readline");ui.preview=newEl("div","cb-preview");ui.tactic=newEl("div","cb-tactic");line.append(ui.preview,ui.tactic);
 ui.finisher=newEl("div","cb-finisher");ui.finisher.hidden=true;
 const actions=newEl("div","cb-actions");
 ui.read=newEl("button","cb-read cb-way");ui.read.type="button";
 ui.readLabel=newEl("span","cb-way-title","選んで届ける");ui.readBadge=newEl("span","cb-gain-badge","3枚選択");
 ui.read.append(ui.readLabel,ui.readBadge);
 ui.skill=newEl("button","cb-skill","共鳴解放");ui.skill.type="button";
 ui.skillHint=newEl("span","cb-skill-hint","共鳴が満ちると解放");
 // A method tab only switches modes; the explicit CTA alone sends a reading.
 ui.read.addEventListener("click",()=>selectDeliveryMethod("select"));
 ui.selectSend=newEl("button","cb-select-submit","この言葉を届ける");ui.selectSend.type="button";
 if(tactical)ui.selectSend.addEventListener("click",()=>{summaryEditing=false;render();if(!ui.completion.hidden)ui.completionTitle.focus?.({preventScroll:true});});
 else ui.selectSend.addEventListener("click",()=>perform("read"));
 ui.skill.addEventListener("click",()=>perform("skill"));
 ui.aiPanel=newEl("div","cb-ai-panel");
 const label=newEl("label","cb-ai-label","月・力・星から感じたことを、自分の言葉で");
 ui.aiInput=newEl("textarea","cb-ai-input");ui.aiInput.rows=3;ui.aiInput.maxLength=700;
 ui.aiInput.placeholder="星獣に何を伝えたい？";
 ui.aiInput.setAttribute("aria-describedby","cb-writing-hint cb-writing-reward");label.append(ui.aiInput);
 ui.writingHint=newEl("p","cb-writing-hint");ui.writingHint.id="cb-writing-hint";
 ui.writingReward=newEl("p","cb-writing-reward");ui.writingReward.id="cb-writing-reward";
 ui.aiSend=newEl("button","cb-ai-send","自分の言葉を届ける");ui.aiSend.type="button";
 ui.aiSend.addEventListener("click",sendAiReading);
 ui.aiInput.addEventListener("input",()=>{
  ui.aiSend.disabled=specialLocked()||deliveryMethod!=="write"||story!=="battle"||battle.phase!=="read"||aiBusy||aiCalls>=AI_CALL_LIMIT||Date.now()<aiRetryAt||battle.aiInsightTurn===battle.turn||!(ui.aiInput.value||"").trim();
  setText(ui.writingCount,(ui.aiInput.value||"").length+" / 700文字");
  renderWritingIntent();
 });
 // Keep the text composer and its submit action visible when the software
 // keyboard reduces the iPhone visual viewport. Never change battle numbers.
 const syncComposerViewport=()=>{
  if(root.dataset.composing!=="true")return;
  const viewport=window.visualViewport;
  const availableHeight=viewport?.height||window.innerHeight;
  root.style.setProperty("--cb-visible-height",Math.max(180,Math.round(availableHeight))+"px");
  root.style.setProperty("--cb-visible-top",Math.round(viewport?.offsetTop||0)+"px");
  root.dataset.keyboardTight=String(availableHeight<350);
  // Only the separate writing surface follows Safari's visual viewport.
  // The battlefield and permanent HP/星響 strip never move or resize.
 };
 ui.aiInput.addEventListener("focus",()=>{
  root.dataset.composing="true";syncComposerViewport();
 });
 ui.aiInput.addEventListener("blur",()=>{
  root.dataset.composing="false";root.dataset.keyboardTight="false";
  root.style.removeProperty("--cb-visible-height");
  root.style.removeProperty("--cb-visible-top");
 });
 window.visualViewport?.addEventListener("resize",syncComposerViewport);
 window.visualViewport?.addEventListener("scroll",syncComposerViewport);
 ui.aiResult=newEl("div","cb-ai-result");ui.aiResult.setAttribute("aria-live","polite");
 ui.aiToggle=newEl("button","cb-ai-toggle cb-way");ui.aiToggle.type="button";ui.aiToggle.setAttribute("aria-expanded","false");
 ui.aiToggleLabel=newEl("span","cb-way-title","言葉を添えて届ける");
 ui.writtenBadge=newEl("span","cb-gain-badge","基本 +50");ui.aiToggle.append(ui.aiToggleLabel,ui.writtenBadge);
 ui.aiBody=newEl("div","cb-ai-body");ui.aiBody.hidden=true;
 ui.aiToggle.addEventListener("click",()=>selectDeliveryMethod("write"));
 ui.aiWait=newEl("div","cb-ai-wait","星獣の返答を待っています…");ui.aiWait.setAttribute("role","status");ui.aiWait.hidden=true;
 ui.aiBody.append(ui.writingHint,label,ui.aiResult);ui.aiPanel.append(ui.writingReward,ui.aiWait,ui.aiBody);
 // Keep the original textarea, request button and retry message instances.
 // Only their presentation container changes; the API transaction stays intact.
 ui.writingOverlay=newEl("section","cb-writing-overlay");
 ui.writingOverlay.hidden=true;ui.writingOverlay.setAttribute("role","dialog");
 ui.writingOverlay.setAttribute("aria-modal","true");
 ui.writingOverlay.setAttribute("aria-label","自分の言葉で届ける");
 const writingHeader=newEl("header","cb-writing-header");
 const writingBack=newEl("button","cb-writing-back","‹ 戦闘へ戻る");writingBack.type="button";
 writingBack.addEventListener("click",()=>{
  if(story!=="battle"||battle.phase!=="read"||aiBusy||dialogueBusy||committing||specialLocked())return;
  ui.aiInput.blur();
  modalIndex=-1;readingOpen=false;deliveryMethod=null;aiPanelOpen=false;render();
 });
 const writingTitle=newEl("strong","cb-writing-title","自分の言葉で届ける");
 writingHeader.append(writingBack,writingTitle);
 const writingContext=newEl("div","cb-writing-context");
 ui.writingMood=newEl("span","cb-writing-mood","星獣の心象：閉ざす");
 ui.writingBonus=newEl("strong","cb-writing-bonus","共鳴 +50");
 writingContext.append(ui.writingMood,ui.writingBonus,ui.writingObservation);
 const writingReference=newEl("div","cb-writing-reference");
 writingReference.append(newEl("span","cb-writing-reference-label","カードを参考にする（任意）"));
 for(let i=0;i<3;i++){
  const cardReference=newEl("button","cb-writing-reference-card",["月｜現在地","力｜行動","星｜届け方"][i]);
  cardReference.type="button";cardReference.addEventListener("click",()=>openCard(i));
  writingReference.append(cardReference);
 }
 const writingPanel=newEl("div","cb-writing-panel");
 writingPanel.append(writingReference,ui.aiPanel);
 const writingFooter=newEl("div","cb-writing-footer");
 ui.writingCount=newEl("span","cb-writing-count","0 / 700文字");
 if(tactical){
  ui.writingSelect=newEl("select","cb-writing-intent-select");
  for(const [value,title] of [["auto","文章から判断する"],["support","距離を保って話す"],["reach","一歩近づいて話す"]]){
   const option=newEl("option","",title);option.value=value;ui.writingSelect.append(option);
  }
  ui.writingSelect.addEventListener("change",renderWritingIntent);
  ui.writingSelectLabel=newEl("label","cb-writing-intent-label");
  ui.writingSelectLabel.append(newEl("span","","意図した行動を確認・修正"),ui.writingSelect);
  writingFooter.append(ui.writingIntent,ui.writingSelectLabel);
 }
 writingFooter.append(ui.writingCount,ui.aiSend);
 ui.writingOverlay.append(writingHeader,writingContext,writingPanel,writingFooter);
 ui.wayHint=newEl("p","cb-way-hint","書けなくても大丈夫。解釈だけでも届けられます。");
 ui.selectionReason=newEl("p","cb-selection-reason");ui.selectionReason.setAttribute("role","status");
 const methods=newEl("div","cb-delivery-methods");ui.methods=methods;methods.append(ui.read,ui.aiToggle);
 actions.append(ui.skill,ui.skillHint);ui.actions=actions;ui.line=line;
 ctr.append(ui.goal,ui.goalDetail,ui.commandPrompt,ui.observation,tarotHeader,methods,cardBox,ui.triangle,ui.tacticalPreview,ui.tarotReview,ui.slots,ui.selectionReason,ui.selectSend,ui.wayHint,line,ui.finisher,actions);
 // Structural split: the arena never reflows when reading/dialogue toggles.
 // The existing HUD elements and shared dialogue/controller stay canonical.
 const statusBand=newEl("div","cb-status-band");
 statusBand.setAttribute("aria-label",tactical?"共鳴維持力と星響":"シオリエルのHPと星響");
 statusBand.append(hero);
 arena.append(enemy);
 ctr.append(narr);
 frame.append(arena,statusBand,ctr);
 ui.toast=newEl("div","cb-toast");ui.toast.hidden=true;
 ui.guide=newEl("div","cb-tutorial");ui.guide.hidden=true;
 ui.finale=newEl("div","cb-finale");ui.finale.hidden=true;
 ui.modal=newEl("div","cb-card-overlay");ui.modal.hidden=true;ui.modal.setAttribute("role","dialog");
 ui.modal.setAttribute("aria-modal","true");ui.modal.setAttribute("aria-label","カードの解釈");
 const shade=newEl("button","cb-card-shade");shade.type="button";shade.setAttribute("aria-label","カードを閉じる");
 shade.addEventListener("click",closeCard);
 const panel=newEl("div","cb-card-panel");
 const modalHeader=newEl("div","cb-modal-header");
 const close=newEl("button","cb-modal-close","× 閉じる");ui.modalClose=close;close.type="button";close.addEventListener("click",closeCard);
 ui.modalMood=newEl("div","cb-modal-mood","星獣の心象：閉ざす");
 ui.modalSelected=newEl("div","cb-modal-selected","3つの解釈から選んでください");
 ui.modalPage=newEl("span","cb-modal-page","1 / 3");ui.modalHint=newEl("p","cb-modal-hint");ui.modalHint.hidden=true;
 ui.modalTitle=newEl("div","cb-modal-title");ui.modalImage=newEl("img","cb-modal-image");ui.modalWords=newEl("div","cb-modal-words");
 const modalNav=newEl("div","cb-modal-navigation");ui.modalNav=modalNav;
 ui.modalPrev=newEl("button","cb-modal-prev","‹ 前のカード");ui.modalNext=newEl("button","cb-modal-next","次のカード ›");
 ui.modalPrev.type=ui.modalNext.type="button";
 ui.modalPrev.addEventListener("click",()=>moveViewedCard(-1));ui.modalNext.addEventListener("click",()=>moveViewedCard(1));
 modalNav.append(ui.modalPrev,ui.modalNext);
 modalHeader.append(ui.modalTitle,close);
 panel.append(modalHeader,ui.modalMood,ui.modalPage,ui.modalImage,ui.modalHint,ui.modalSelected,ui.modalWords,modalNav);ui.modal.append(shade,panel);
 let swipeX=null;
 panel.addEventListener("touchstart",e=>{swipeX=e.touches.length===1?e.touches[0].clientX:null;},{passive:true});
 panel.addEventListener("touchend",e=>{if(swipeX===null||e.changedTouches.length!==1)return;const delta=e.changedTouches[0].clientX-swipeX;swipeX=null;if(Math.abs(delta)>55)moveViewedCard(delta<0?1:-1);},{passive:true});
  document.addEventListener("keydown",e=>{if(modalIndex<0)return;if(e.key==="Escape"){e.preventDefault();closeCard();}else if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();moveViewedCard(e.key==="ArrowRight"?1:-1);}else if(e.key==="Tab"){const focusables=[...ui.modal.querySelectorAll("button:not([disabled])")].filter(el=>el.getClientRects().length);if(!focusables.length)return;const first=focusables[0],last=focusables[focusables.length-1];if(e.shiftKey&&(document.activeElement===first||!ui.modal.contains(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||!ui.modal.contains(document.activeElement))){e.preventDefault();first.focus();}}});
 const cutin=newEl("div","cb-cutin");ui.cutin=cutin;cutin.setAttribute("aria-label","シオンとシオリエルの共鳴解放");
 for(const [actor,name] of [["shion","シオン"],["shioriel","シオリエル"]]){
   const panel=newEl("div","cb-cut-panel cb-cut-"+actor);
   const face=newEl("img","cb-cut-face");face.src=CUTINS[actor];face.alt=name;face.draggable=false;
   // These hidden-at-boot img elements start loading before any battle action.
   face.addEventListener("error",()=>{face.hidden=true;});
   panel.append(face);cutin.append(panel);
 }
 cutin.append(newEl("div","cb-cut-title","共鳴解放"));
 const technique=newEl("div","cb-technique");technique.setAttribute("aria-hidden","true");
 technique.append(newEl("div","cb-technique-ray"),newEl("div","cb-technique-ring"));
 ui.selection=newEl("div","cb-special-selection");ui.selection.hidden=true;ui.selection.setAttribute("role","dialog");ui.selection.setAttribute("aria-modal","true");ui.selection.setAttribute("aria-label","どのカードの言葉を届けますか？");
 ui.artPlayback=newEl("div","cb-special-art");ui.artPlayback.hidden=true;
 ui.artBackdrop=newEl("img","cb-special-backdrop");ui.artBackdrop.alt="";
 ui.artImage=newEl("img","cb-special-foreground");ui.artImage.alt="共鳴解放の技イラスト";
 ui.artCaption=newEl("div","cb-special-caption");
 ui.artTitle=newEl("strong","cb-special-art-title");
 ui.artReading=newEl("span","cb-special-art-reading");
 ui.artCaption.append(ui.artTitle,ui.artReading);
 ui.artPlayback.append(ui.artBackdrop,ui.artImage,ui.artCaption);
 // Light-only aftermath. Never duplicate the user's submitted words or
 // add a second speech window after Shion and Caritas have finished speaking.
 const written=newEl("div","cb-written-light");written.setAttribute("aria-hidden","true");
 written.append(newEl("div","cb-written-ring"));
 ui.saveProblem=newEl("div","cb-save-problem");ui.saveProblem.hidden=true;
 ui.completion=newEl("section","cb-completion");ui.completion.hidden=true;
 ui.completion.setAttribute("aria-label","三枚のリーディングを確認");
 const completionBody=newEl("div","cb-completion-body");
 ui.completionTitle=newEl("h2","cb-completion-title","心象リーディング");ui.completionTitle.tabIndex=-1;
 ui.completionCards=newEl("div","cb-completion-cards");
 const wordsBox=newEl("section","cb-completion-message");ui.completionMessage=wordsBox;
 ui.completionWords=newEl("div","cb-completion-words");
 wordsBox.append(newEl("h3","","紡いだ言葉"),ui.completionWords);
 ui.completionForecast=newEl("p","cb-completion-forecast");
 ui.completionSend=newEl("button","cb-completion-send","この言葉を届ける");ui.completionSend.type="button";
 ui.completionSend.addEventListener("click",()=>{if(!ui.completion.hidden&&deliveryMethod==="select")perform("read");});
 const editReading=newEl("button","cb-completion-edit","選び直す");ui.completionEdit=editReading;editReading.type="button";
 editReading.addEventListener("click",()=>openCard(0));
 const completionBack=newEl("button","cb-completion-back","‹ 戦闘へ戻る");completionBack.type="button";
 completionBack.addEventListener("click",()=>{if(story!=="battle"||battle.phase!=="read"||aiBusy||committing||dialogueBusy)return;modalIndex=-1;readingOpen=false;deliveryMethod=null;summaryEditing=false;render();});
 ui.completionSubtitle=newEl("p","cb-completion-subtitle","カードをタップして意味を選ぼう");
 completionBody.append(completionBack,ui.completionTitle,ui.completionSubtitle,ui.completionCards,wordsBox,ui.completionForecast,ui.completionSend,editReading);
 ui.completion.append(completionBody);root.append(ui.completion);
 root.append(ui.selection,ui.artPlayback,ui.saveProblem,frame,written,ui.readingIntro,ui.toast,ui.guide,ui.finale,cutin,technique,ui.writingOverlay,ui.modal);shell.appendChild(root);
 ui.victoryLight=newEl("div","cb-victory-light");
 ui.victoryLight.hidden=true;ui.victoryLight.setAttribute("aria-hidden","true");
 ui.victoryLight.style.setProperty?.("--cb-victory-fade",VICTORY_FADE_MS+"ms");
 ui.victoryLight.style.setProperty?.("--cb-map-reveal",MAP_REVEAL_MS+"ms");
 shell.appendChild(ui.victoryLight);
 ui.camera=window.CaritasBattleCamera?.mount({root,arena,input:ui.aiInput,
  actors:[beast,veil,release,shion,angel],frame,statusBand})||null;
 dialogue=window.TarotDialogueUI.bind({
   // Bind original main/Alenon DOM, never create an encounter-specific frame.
   layer:document.getElementById("dialogue-layer"),
   button:document.getElementById("dialogue-advance"),
   speaker:document.getElementById("dialogue-speaker"),
   text:document.getElementById("dialogue-text"),
   next:document.getElementById("dialogue-next"),
   onAdvance:advanceDialogue
 });
 preloadSpecialArt();
 // The portrait editor opens on the live reading frame with the encounter's in-memory store.
 if(actorEditorPreview&&ui.camera){
  busy=true;lock();story="battle";root.hidden=false;render();
 }else if(!restoreCheckpoint())render();
 if(!publicEntry&&!transformationReplay)window.addEventListener("storage",event=>{if(event.key===SAVE_KEY&&event.newValue!==savedRaw)recoveryScreen();});
 timer=setInterval(tick,160);
 document.addEventListener("visibilitychange",()=>{if(suspended())pauseCinematic();else resumeCinematic();});
 window.addEventListener("pagehide",()=>{pageAway=true;pauseCinematic();clearInterval(timer);timer=0;clearTimeout(toastTimer);ui.toast.hidden=true;});
 window.addEventListener("pageshow",()=>{pageAway=false;if(!timer&&!done)timer=setInterval(tick,160);resumeCinematic();tick();});
 tick();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
window.CaritasEncounterDebug=Object.freeze({getState:()=>({story,done,armed,noticed,owned,transformationReplay,encounterPreview,sceneReady:sceneReady(),distanceToCaritas:distanceToCaritas(),dialogueBusy,readingOpen,committing,cinematicPending:!!cinematicCallback,special:{...record.special},saveBlocked,recovery,revision:record.revision,battle:{...battle,words:[...battle.words]}})});
})();
