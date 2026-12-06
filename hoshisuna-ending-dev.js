/* Isolated dev fixture: same ending runtime; no map, Journey or durable save owner. */
(function(){
  "use strict";
  const cp=window.TarotDevCheckpoints?.resolve(location.search);
  const status=document.getElementById("ending-dev-status"),button=document.getElementById("ending-dev-start"),entry=document.getElementById("ending-dev-entry");
  if(!location.pathname.endsWith("/hoshisuna-ending-dev.html")||cp?.id!=="hoshisuna-ending-only"||cp.temporaryState.fixture!==true){
    status.textContent="開発用チェックポイントが指定されていません。";return;
  }
  const api=window.TarotHoshisunaDemoEnding;
  if(!api||!window.TarotDialogueUI?.create){status.textContent="終点演出を読み込めません。再読み込みしてください。";return;}
  const record=api.createPreviewRecorder(()=>cp.temporaryState.caritasRescued===true);
  async function ready(){
    button.disabled=true;
    status.textContent="素材を読み込んでいます。";
    if(!await api.preload()){status.textContent="素材を読み込めません。再読み込みしてください。";return;}
    status.textContent="本番セーブには書き込みません。再読み込みで再生できます。";
    button.disabled=false;
  }
  button.addEventListener("click",()=>{
    if(button.disabled)return;
    button.disabled=true;
    const started=api.start({record,showBlessing:new URLSearchParams(location.search).get("blessing")!=="off",lock:()=>{entry.hidden=true;entry.style.display="none";}});
    if(!started){status.textContent="開始できませんでした。再読み込みしてください。";}
  });
  ready();
})();
