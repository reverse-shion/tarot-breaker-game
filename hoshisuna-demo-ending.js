/* Starroad demo boundary. Remove this module and its narrow runtime hooks when the cave opens. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports) module.exports=api;
  else {
    root.TarotHoshisunaDemoEnding=api;
    if(root.TarotHoshisunaEntry?.publicMode||root.TarotDevCheckpoints?.resolve(root.location.search)?.id==="hoshisuna-encounter-ending") api.preload();
  }
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const TIME=Object.freeze({stop:500,dark:2000,back:1500,flip:1200,hold:2000,zoom:600,crack:800,linger:2500,black:2000,storyIntro:1500,story:3000,storyOut:1000,pause:1000,art:1800,blessing:1500,logo:1000,actions:700,guard:300,end:0});
  const SPAWN=Object.freeze({player:Object.freeze({x:1025,y:294}),companion:Object.freeze({x:1051,y:344}),direction:"up"});
  const MOUTH=Object.freeze({y:222,left:985,right:1060});
  const ZONE=Object.freeze({left:970,right:1088,top:185,bottom:310});
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
  const inside=p=>valid(p)&&p.x>=ZONE.left&&p.x<=ZONE.right&&p.y>=ZONE.top&&p.y<=ZONE.bottom;
  function crossesMouth(from,to){
    if(!valid(from)||!valid(to)||from.y<=MOUTH.y||to.y>MOUTH.y)return false;
    const x=from.x+(to.x-from.x)*(from.y-MOUTH.y)/(from.y-to.y);
    return x>=MOUTH.left&&x<=MOUTH.right;
  }
  // A restored spawn is inside the outer zone: waiting cannot re-arm.
  function createGate(spawn){
    let armed=!inside(spawn);
    return Object.freeze({observe(from,to){
      if(!valid(from)||!valid(to)||Math.hypot(to.x-from.x,to.y-from.y)<1e-6)return false;
      if(!inside(to))armed=true;
      if(!armed||!crossesMouth(from,to))return false;
      armed=false;return true;
    },get armed(){return armed;}});
  }

  // Encounter preview has no authority to touch production Progress.
  // Only actual rescue completion may create the page-local ending receipt.
  function createPreviewRecorder(isRescued){
    let reached=false;
    return ()=>{
      if(isRescued()!==true)return {ok:false};
      const repeat=reached;reached=true;
      return {ok:true,repeat};
    };
  }

  // Dialogue taps and fully revealed story text advance; repeat-only skip cancels timers.
  function createSequence({schedule,cancel,render,crackCue}){
    let phase="idle",timer=null,repeat=false,cancelCue=null,skipped=false;
    function clear(){if(timer!==null){cancel(timer);timer=null;}}
    function show(next){phase=next;render(phase,repeat,skipped);}
    function after(next,delay){timer=schedule(()=>{timer=null;next();},delay);}
    function timed(name,next){show(name);after(next,TIME[name]);}
    function end(){clear();show("end");}
    function finish(skipBlessing){clear();if(phase==="zoom"){try{cancelCue?.();}catch(_){}}cancelCue=null;skipped=skipBlessing;timed("guard",end);}
    function closing(){timed("storyOut",()=>timed("pause",()=>timed("art",()=>timed("blessing",()=>timed("logo",()=>timed("actions",end))))));}
    function story(){timed("storyIntro",()=>timed("story",closing));}
    function crack(){show("crack");cancelCue=null;after(()=>timed("linger",()=>timed("black",story)),TIME.crack);}
    function zoom(){show("zoom");try{cancelCue=crackCue(TIME.zoom);}catch(_){}after(crack,TIME.zoom);}
    function start(again){
      if(phase!=="idle")return false;
      repeat=again===true;
      timed("stop",()=>timed("dark",()=>timed("back",()=>timed("flip",()=>timed("hold",()=>show("line1"))))));
      return true;
    }
    function tap(){
      if(phase==="line1"){show("line2");return true;}
      if(phase==="line2"){zoom();return true;}
      if(["story","storyOut","pause","art","blessing","logo","actions"].includes(phase)){finish(false);return true;}
      return false;
    }
    function skip(){if(!repeat||["idle","guard","end"].includes(phase))return false;finish(true);return true;}
    return Object.freeze({start,tap,skip,get phase(){return phase;}});
  }

  const FRONT="./assets/tarot/major/07-the-chariot.webp";
  const BACK="./assets/tarot/backs/tarot-card-back.webp";
  const CRACK="./assets/events/hoshisuna/ending/chariot-compass-crack.webp";
  const LOGO="./assets/ui/title/tarot-breaker-logo.webp";
  const SITE="https://reverse-shion.github.io/lumiere-gate.html";
  const BLESSING="その選択に星の導きがあらんことを";
  let loading=null,imagesReady=false,active=false;
  function preload(){
    if(loading)return loading;
    const load=src=>new Promise((resolve,reject)=>{
      const img=new Image();img.onload=()=>img.naturalWidth&&img.naturalHeight?resolve(img):reject(Error(src));
      img.onerror=()=>reject(Error(src));img.src=src;
    });
    // Optional art must never prevent the already-authorized story ending.
    load(LOGO).catch(error=>console.warn("[Demo ending] logo unavailable",error));
    loading=Promise.all([load(FRONT),load(BACK),load(CRACK)]).then(()=>{imagesReady=true;return true;}).catch(error=>{
      console.warn("[Demo ending] card asset unavailable",error);
      loading=null;return false;
    });
    return loading;
  }

  // A single restrained glass-like crack, synthesized on the second dialogue tap.
  // No existing BGM node, gain, playback state or audio file is touched.
  function playCrack(delay=0){
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext)return;
    const context=new AudioContext();
    const duration=.24,n=Math.ceil(context.sampleRate*duration),buffer=context.createBuffer(1,n,context.sampleRate),data=buffer.getChannelData(0);
    let seed=8271;
    for(let i=0;i<n;i++){seed=(seed*1664525+1013904223)>>>0;data[i]=((seed/4294967296)*2-1)*Math.exp(-i/(n*.11));}
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    filter.type="bandpass";filter.frequency.value=3100;filter.Q.value=.85;gain.gain.value=.12;
    source.buffer=buffer;source.connect(filter);filter.connect(gain);gain.connect(context.destination);
    source.onended=()=>{context.close().catch(()=>{});};
    try{source.start(context.currentTime+delay/1000);context.resume().catch(()=>context.close().catch(()=>{}));}catch(_){context.close().catch(()=>{});}
    return ()=>{try{source.stop();}catch(_){}context.close().catch(()=>{});};
  }

  function start({record,lock,showBlessing=true}={}){
    if(active)return false;
    if(!window.TarotDialogueUI?.create){console.warn("[Demo ending] shared dialogue unavailable");return false;}
    if(!imagesReady){preload();return false;}
    let saved;
    try{saved=record();}catch(error){console.warn("[Demo ending] save unavailable",error);return false;}
    if(!saved?.ok)return false;
    active=true;lock();
    const el=document.createElement("section");el.id="hoshi-demo-ending";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-label","体験版の終点");
    el.innerHTML='<div class="hde-veil" aria-hidden="true"></div><div class="hde-stars" aria-hidden="true"></div>'+
      '<div class="hde-card" aria-hidden="true"><div class="hde-rotor">'+
      '<img class="hde-back" alt="" src="'+BACK+'"><div class="hde-front"><img alt="" src="'+FRONT+'">'+
      '<div class="hde-crack"><img alt="" src="'+CRACK+'"></div>'+
      '</div></div><span class="hde-arcana">VII ・ 戦車</span></div>'+

      '<button type="button" class="hde-skip" hidden>演出をスキップ</button>'+
      '<div class="hde-curtain" aria-hidden="true"></div>'+
      '<div class="hde-final" hidden><h1 class="hde-story" tabindex="-1">この先の物語は、<br>まだ開かれていない。</h1>'+
      '<div class="hde-ending-art" aria-hidden="true"><div class="hde-ending-card"><img class="hde-ending-front" alt="" src="'+FRONT+'"><img class="hde-ending-crack" alt="" src="'+CRACK+'"></div></div>'+
      '<p class="hde-blessing" aria-hidden="true">'+BLESSING+'</p>'+
      '<div class="hde-ending-logo" aria-hidden="true"><img class="hde-logo-image" alt="TAROT BREAKER" src="'+LOGO+'"><span class="hde-logo-fallback" hidden>TAROT BREAKER</span></div>'+
      '<div class="hde-actions" inert aria-hidden="true"><button class="hde-title" type="button" disabled>タイトルへ</button><a class="hde-site" tabindex="-1" aria-disabled="true" target="_blank" rel="noopener noreferrer">リュミエールの間へ</a></div></div>';
    document.body.append(el);
    for(const [key,value] of Object.entries(TIME))el.style.setProperty("--hde-"+key,value+"ms");
    const dialogue=window.TarotDialogueUI.create({mount:el,ids:{layer:"hde-shared-dialogue",advance:"hde-dialogue-advance",speaker:"hde-dialogue-speaker",text:"hde-dialogue-text"}});
    const skip=el.querySelector(".hde-skip"),final=el.querySelector(".hde-final"),title=el.querySelector(".hde-title");
    const storyText=el.querySelector(".hde-story"),actions=el.querySelector(".hde-actions"),site=el.querySelector(".hde-site");
    const art=el.querySelector(".hde-ending-art"),logo=el.querySelector(".hde-ending-logo"),blessing=el.querySelector(".hde-blessing");
    const front=el.querySelector(".hde-ending-front"),crackImage=el.querySelector(".hde-ending-crack"),logoImage=el.querySelector(".hde-logo-image");
    function fallback(img,onError){img.addEventListener("error",onError,{once:true});if(img.complete&&!img.naturalWidth)onError();}
    fallback(front,()=>{el.querySelector(".hde-ending-card").hidden=true;});
    fallback(crackImage,()=>{crackImage.hidden=true;});
    fallback(logoImage,()=>{logoImage.hidden=true;el.querySelector(".hde-logo-fallback").hidden=false;});
    const postStory=["storyIntro","story","storyOut","pause","art","blessing","logo","actions","guard","end"];
    const sequence=createSequence({schedule:(fn,ms)=>setTimeout(fn,ms),cancel:id=>clearTimeout(id),crackCue:playCrack,
      render(phase,repeat,skipped){
        el.dataset.phase=phase;
        const speaking=phase==="line1"||phase==="line2";
        if(speaking){dialogue.show({speaker:"シオン",actor:"shion",text:phase==="line1"?"オレはこのまま進む。":"少しだけ不安はあるが、きっと大丈夫"});}
        else {dialogue.hide();}
        skip.hidden=!repeat||["guard","end"].includes(phase);
        final.hidden=!postStory.includes(phase);
        const usable=phase==="end";
        storyText.setAttribute("aria-hidden",String(!["storyIntro","story","storyOut"].includes(phase)));
        art.setAttribute("aria-hidden",String(!["art","blessing","logo","actions","guard","end"].includes(phase)));
        logo.setAttribute("aria-hidden",String(!["logo","actions","guard","end"].includes(phase)));
        const blessVisible=showBlessing&&!skipped&&["blessing","logo","actions","guard","end"].includes(phase);
        blessing.hidden=!showBlessing||skipped;
        blessing.setAttribute("aria-hidden",String(!blessVisible));
        actions.inert=!usable;
        actions.toggleAttribute("inert",!usable);
        actions.setAttribute("aria-hidden",String(!usable));
        title.disabled=!usable;
        site.tabIndex=usable?0:-1;
        site.setAttribute("aria-disabled",String(!usable));
        if(usable){site.href=SITE;title.focus({preventScroll:true});}
        else site.removeAttribute("href");
        if(phase==="story"){storyText.tabIndex=0;storyText.focus({preventScroll:true});}
        else storyText.tabIndex=-1;
      }});
    dialogue.setAdvanceHandler(()=>sequence.tap());
    skip.addEventListener("click",event=>{event.stopPropagation();sequence.skip();});
    function advanceStory(event){
      if(!["story","storyOut","pause","art","blessing","logo","actions"].includes(sequence.phase))return;
      event.preventDefault();event.stopPropagation();sequence.tap();
    }
    final.addEventListener("click",advanceStory);
    storyText.addEventListener("keydown",event=>{if(!event.repeat&&["Enter"," ","Spacebar"].includes(event.key))advanceStory(event);});
    title.addEventListener("click",event=>{if(sequence.phase==="end")location.replace("./index.html");else event.preventDefault();});
    site.addEventListener("click",event=>{if(sequence.phase!=="end")event.preventDefault();});
    // The site link opens only on explicit activation, in another browsing context.
    // This page and its final overlay stay intact on return.
    window.dispatchEvent(new CustomEvent("tarot-breaker:demo-ending-start"));
    sequence.start(saved.repeat);
    return true;
  }
  return Object.freeze({TIME,SPAWN,MOUTH,ZONE,SITE,BLESSING,crossesMouth,createGate,createPreviewRecorder,createSequence,preload,start});
});
