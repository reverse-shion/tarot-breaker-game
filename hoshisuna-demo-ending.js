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
  const TIME=Object.freeze({stop:500,dark:2000,back:1500,flip:1200,hold:2000,crack:800,linger:2500,black:2000,end:1500});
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

  // Explicit state machine: only dialogue taps advance, repeat-only skip cancels timers.
  function createSequence({schedule,cancel,render,crackCue}){
    let phase="idle",timer=null,repeat=false;
    function clear(){if(timer!==null){cancel(timer);timer=null;}}
    function show(next){phase=next;render(phase,repeat);}
    function after(next,delay){timer=schedule(()=>{timer=null;next();},delay);}
    function timed(name,next){show(name);after(next,TIME[name]);}
    function end(){clear();show("end");}
    function crack(){show("crack");try{crackCue();}catch(_){}after(()=>timed("linger",()=>timed("black",end)),TIME.crack);}
    function start(again){
      if(phase!=="idle")return false;
      repeat=again===true;
      timed("stop",()=>timed("dark",()=>timed("back",()=>timed("flip",()=>timed("hold",()=>show("line1"))))));
      return true;
    }
    function tap(){
      if(phase==="line1"){show("line2");return true;}
      if(phase==="line2"){crack();return true;}
      return false;
    }
    function skip(){if(!repeat||phase==="idle"||phase==="end")return false;end();return true;}
    return Object.freeze({start,tap,skip,get phase(){return phase;}});
  }

  const FRONT="./assets/tarot/major/07-the-chariot.webp";
  const BACK="./assets/tarot/backs/tarot-card-back.webp";
  const SITE="https://reverse-shion.github.io/lumiere-gate.html";
  let loading=null,imagesReady=false,active=false;
  function preload(){
    if(loading)return loading;
    const load=src=>new Promise((resolve,reject)=>{
      const img=new Image();img.onload=()=>img.naturalWidth&&img.naturalHeight?resolve(img):reject(Error(src));
      img.onerror=()=>reject(Error(src));img.src=src;
    });
    loading=Promise.all([load(FRONT),load(BACK)]).then(()=>{imagesReady=true;return true;}).catch(error=>{
      console.warn("[Demo ending] card asset unavailable",error);
      loading=null;return false;
    });
    return loading;
  }

  // A single restrained glass-like crack, synthesized on the second dialogue tap.
  // No existing BGM node, gain, playback state or audio file is touched.
  function playCrack(){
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
    try{source.start();context.resume().catch(()=>context.close().catch(()=>{}));}catch(_){context.close().catch(()=>{});}
  }

  function start({record,lock}={}){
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
      '<svg class="hde-crack" viewBox="0 0 1024 1536" preserveAspectRatio="none"><path pathLength="1" class="hde-crack-shadow" d="M600 1008 L581 995 L586 977 L566 969 L571 950 L548 940 L554 922 L535 910"/><path pathLength="1" class="hde-crack-shadow hde-crack-branch" d="M571 950 L592 944 L598 927"/><path pathLength="1" class="hde-crack-light" d="M600 1008 L581 995 L586 977 L566 969 L571 950 L548 940 L554 922 L535 910"/><path pathLength="1" class="hde-crack-light hde-crack-branch" d="M571 950 L592 944 L598 927"/><path pathLength="1" class="hde-crack-core" d="M600 1008 L581 995 L586 977 L566 969 L571 950 L548 940 L554 922 L535 910"/><path pathLength="1" class="hde-crack-core hde-crack-branch" d="M571 950 L592 944 L598 927"/></svg>'+
      '</div></div><span class="hde-arcana">VII ・ 戦車</span></div>'+

      '<button type="button" class="hde-skip" hidden>演出をスキップ</button>'+
      '<div class="hde-final" hidden><div class="hde-sigil" aria-hidden="true">✧</div><div class="hde-logo">TAROT BREAKER</div>'+
      '<div class="hde-rule" aria-hidden="true"></div><h1>この先の物語は、<br>まだ開かれていない。</h1><p>体験版はここまで</p>'+
      '<button class="hde-title" type="button">タイトルへ</button><a class="hde-site" href="'+SITE+'" target="_blank" rel="noopener noreferrer">公式サイトへ</a></div>';
    document.body.append(el);
    for(const [key,value] of Object.entries(TIME))el.style.setProperty("--hde-"+key,value+"ms");
    const dialogue=window.TarotDialogueUI.create({mount:el,ids:{layer:"hde-shared-dialogue",advance:"hde-dialogue-advance",speaker:"hde-dialogue-speaker",text:"hde-dialogue-text"}});
    const skip=el.querySelector(".hde-skip"),final=el.querySelector(".hde-final"),title=el.querySelector(".hde-title");
    const sequence=createSequence({schedule:(fn,ms)=>setTimeout(fn,ms),cancel:id=>clearTimeout(id),crackCue:playCrack,
      render(phase,repeat){
        el.dataset.phase=phase;
        const speaking=phase==="line1"||phase==="line2";
        if(speaking){dialogue.show({speaker:"シオン",actor:"shion",text:phase==="line1"?"オレはこのまま進む。":"少しだけ不安はあるが、きっと大丈夫"});}
        else {dialogue.hide();}
        skip.hidden=!repeat||phase==="end";
        final.hidden=phase!=="end";
        if(phase==="end"){title.focus({preventScroll:true});}
      }});
    dialogue.setAdvanceHandler(()=>sequence.tap());
    skip.addEventListener("click",()=>sequence.skip());
    title.addEventListener("click",()=>location.replace("./index.html"),{once:true});
    // The site link opens only on explicit activation, in another browsing context.
    // This page and its final overlay stay intact on return.
    window.dispatchEvent(new CustomEvent("tarot-breaker:demo-ending-start"));
    sequence.start(saved.repeat);
    return true;
  }
  return Object.freeze({TIME,SPAWN,MOUTH,ZONE,SITE,crossesMouth,createGate,createPreviewRecorder,createSequence,preload,start});
});
