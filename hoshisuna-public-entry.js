// Only completed map entries and rescues are durable. Combat is transient.
(function (root) {
  "use strict";
  const checkpoint = {mapId:"hoshisuna", spawnId:"west_entrance"};
  const params = new URLSearchParams(location.search);
  const dev = params.getAll("dev").length === 1 && params.get("dev") === "hoshisuna";
  if (dev) return;
  const arrival = location.search === "?from=garden";
  const continueUrl = location.search === "?entry=continue";
  const progress = root.TarotProgressCore.createProgress();
  // Like the other public maps, a reload must return to Title. Only a
  // fresh one-shot internal entry can open the runtime; Continue owns resume.
  const resume = continueUrl;
  if (!(arrival || continueUrl) || !root.TarotRuntimeEntry.requireInternal({title:"./index.html"}).ok) {
    root.__tarotRuntimeEntryRejected = true;
    if (!(arrival || continueUrl)) location.replace("./index.html");
    return;
  }

  const rescue = "hoshisuna_caritas_rescued";
  const handoff = root.TarotProgressCore.arrivalHandoff;
  let token, store, initial, settled = false;
  function read() {
    const load = progress.load();
    if (load.status !== "valid") throw Error("星砂の道のセーブを読み込めません");
    return load.state;
  }
  function atEntrance(state) {
    return state.checkpoint.mapId === checkpoint.mapId && state.checkpoint.spawnId === checkpoint.spawnId;
  }
  function atStarroad(state) {
    return state.checkpoint.mapId === checkpoint.mapId && ["west_entrance","cave_approach"].includes(state.checkpoint.spawnId);
  }
  function prepare() {
    initial = read();
    if (resume) {
      if (!atStarroad(initial)) throw Error("星砂の道の保存地点が一致しません");
    } else {
      const receipt = JSON.parse(sessionStorage.getItem(handoff.HANDOFF_KEY));
      token = receipt?.token;
      store = handoff.createHandoffStore({storage:sessionStorage, now:Date.now, createToken:()=>crypto.randomUUID()});
      const claim = store.claim({token,destinationMapId:checkpoint.mapId,spawnId:checkpoint.spawnId,state:initial});
      if (!claim.ok || claim.receipt.edge.reason !== "garden_to_hoshisuna") throw Error("星門庭園からの移動を確認できません");
    }
  }
  function settle(readiness) {
    const current = read();
    if (JSON.stringify(current) !== JSON.stringify(initial)) throw Error("読み込み中にセーブが変更されました");
    if (!handoff.READINESS_KEYS.every(key=>readiness[key] === true)) throw Error("到着の準備が完了していません");
    if (!resume) {
      const result = store.commit({token,destinationMapId:checkpoint.mapId,spawnId:checkpoint.spawnId,progress,readiness});
      if (!result.ok) throw Error("星砂の道への到着を保存できません");
    }
    settled = true;
  }
  function saveRescue() {
    const current = read();
    if (!settled || !atEntrance(current)) return false;
    return progress.completeEvent(rescue,checkpoint).persisted;
  }
  function departToGarden(){
    if(!settled) root.TarotTransitionDebug?.report("west: arrival-not-settled");
    if(!settled) return false;
    const current=read();
    if(!atStarroad(current)) root.TarotTransitionDebug?.report("west: checkpoint-mismatch");
    if(!atStarroad(current)) return false;
    const issued=root.TarotStarroadReturn.issueReturn(handoff,root.sessionStorage,current,()=>crypto.randomUUID());
    if(!issued.ok){root.TarotTransitionDebug?.report("west: "+issued.reason);return false;}
    const navigationResult=root.TarotRuntimeEntry.navigate("./index.html?from=hoshisuna");
    root.TarotTransitionDebug?.report(navigationResult.ok?"west: navigation-issued":"west: "+navigationResult.reason);
    return navigationResult.ok;
  }
  function recordEnding(){
    if(!settled) return {ok:false};
    const current=read();
    if(!atStarroad(current)||!current.completedEvents.includes(rescue)) return {ok:false};
    const result=progress.recordDemoEnding();
    return {ok:result.persisted===true,repeat:result.repeat===true};
  }
  root.TarotHoshisunaEntry = Object.freeze({publicMode:true, prepare, settle, saveRescue, departToGarden, recordEnding,
    get spawnId(){return resume && initial?.checkpoint.spawnId === "cave_approach" ? "cave_approach" : "west_entrance";},
    get rescued(){return initial?.completedEvents.includes(rescue) === true;}});
})(window);
