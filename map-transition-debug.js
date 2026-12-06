/* Opt-in, same-tab, build-path scoped diagnostics. No gameplay authority. */
(function(root){
  "use strict";
  const path=root.location.pathname;
  const key="tarot-breaker:map-debug:"+path.slice(0,path.lastIndexOf("/")+1);
  let enabled=false;
  try {
    if(root.location.hash==="#map-debug-off"){root.sessionStorage.removeItem(key);return;}
    if(root.location.hash==="#map-debug"){root.sessionStorage.setItem(key,"1");enabled=true;}
    else enabled=root.sessionStorage.getItem(key)==="1";
  }catch(_){enabled=root.location.hash==="#map-debug";}
  if(!enabled)return;
  let panel,last="待機中",sampleText="",near=false,lastDraw=-Infinity;
  function draw(force=false){
    const now=root.performance.now();
    if(!force&&now-lastDraw<200)return;
    lastDraw=now;
    if(!root.document.body)return;
    if(!panel){
      panel=root.document.createElement("div");
      panel.id="tarot-map-transition-debug";
      panel.setAttribute("aria-hidden","true");
      Object.assign(panel.style,{position:"fixed",top:"max(8px, env(safe-area-inset-top))",left:"8px",maxWidth:"calc(100vw - 16px)",padding:"5px 7px",background:"rgba(10,15,29,.88)",color:"#fff",font:"11px/1.4 monospace",whiteSpace:"pre-wrap",overflowWrap:"anywhere",zIndex:"2147483647",pointerEvents:"none"});
      root.document.body.appendChild(panel);
    }
    panel.textContent="MAP DEBUG\n"+last+"\n"+sampleText;
  }
  function report(code,nearOnly=false){
    try{if(nearOnly&&!near)return;last=String(code).slice(0,220);draw(true);}catch(_){}
  }
  function sample(direction,from,to,dt,crossed,cancelReason,flags){
    try{
      const x=direction==="west"?(root.TarotStarroadReturn?.WEST_LINE.x??65):1398;
      near=Math.min(Math.abs(from.x-x),Math.abs(to.x-x))<=80;
      if(!near)return;
      const xy=p=>Number(p.x).toFixed(1)+","+Number(p.y).toFixed(1);
      sampleText=direction+" "+xy(from)+" → "+xy(to)+"\n"
        +"cross="+(crossed?"YES":"NO")+" dt="+Math.round(dt*1000)+"ms"
        +" move="+(to.moving?"YES":"NO")+" cancel="+String(cancelReason||"-")+"\n"+flags;
      draw();
    }catch(_){}
  }
  root.TarotTransitionDebug=Object.freeze({report,sample});
  try{draw(true);}catch(_){}
})(window);
