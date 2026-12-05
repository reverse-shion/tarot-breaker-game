/* Production Garden Continue adapter. Import has no browser/storage/navigation effects. */
(function(root,factory){
  const common=typeof module==="object"&&module.exports;
  const api=factory(
    common?require("./progress.js"):root.TarotProgressCore,
    common?require("./progress-resume.js"):root.TarotProgressResume,
    common?require("./public-continue.js"):root.TarotPublicContinue,
    common?require("./garden-resume.js"):root.TarotGardenResume
  );
  if(common) module.exports=api; else root.TarotGardenPublicContinue=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(core,resume,publicContinue,gardenResume){
  "use strict";
  const MAP_ID="star_gate_garden";
  const SPAWN_ID="south_gate";
  const JOURNEY_KEY="tarot-breaker:map-journey-v1";
  const copy=value=>JSON.parse(JSON.stringify(value));

  const fail=reason=>Object.freeze({ok:false,reason});
  const returnEntry=search=>search==="?from=hoshisuna";
  const returnInput=token=>({token,destinationMapId:MAP_ID,spawnId:"east_gate"});
  function returnStore(sessionStorage,now,createToken){
    return core.arrivalHandoff.createHandoffStore({storage:sessionStorage,now,createToken});
  }
  function receive({search,storage,sessionStorage,diagnostic,now=Date.now,createToken=()=>crypto.randomUUID()}={}){
    const returning=returnEntry(search);
    if(!returning&&!publicContinue?.validateEntry?.(search||""))
      return fail("invalid-public-entry");
    const progress=core.createProgress({storage,diagnostic});
    const loaded=progress.load();
    let resolved=resume.resolveContinue(loaded), returnToken=null;
    if(returning){
      try{
        if(loaded.status!=="valid") return fail("save-not-valid");
        const receipt=JSON.parse(sessionStorage.getItem(core.arrivalHandoff.HANDOFF_KEY));
        if(receipt?.edge?.reason!=="hoshisuna_to_garden" || receipt.edge.sourceMapId!=="hoshisuna")
          return fail("missing-return-receipt");
        const claim=returnStore(sessionStorage,now,createToken).claim({...returnInput(receipt.token),state:loaded.state});
        if(!claim.ok) return claim;
        returnToken=claim.receipt.token;
        const destination={...claim.receipt.sourceState,checkpoint:{mapId:MAP_ID,spawnId:"east_gate"}};
        resolved=resume.resolveContinue({status:"valid",state:destination});
      }catch(_){return fail("return-receipt-unavailable");}
    }
    if(!resolved.ok) return resolved;
    if(resolved.context.mapId!==MAP_ID||![SPAWN_ID,"east_gate"].includes(resolved.context.spawnId))
      return Object.freeze({ok:false,reason:"not-garden"});
    const projected=gardenResume.projectResolved(resolved);
    if(!projected.ok) return projected;
    return Object.freeze({...projected,progress,returnToken,definition:Object.freeze({id:"public-continue-garden"})});
  }

  function sameContext(a,b){
    return !!a&&!!b&&a.mapId===b.mapId&&a.spawnId===b.spawnId&&a.companion===b.companion&&
      JSON.stringify(a.completedEvents)===JSON.stringify(b.completedEvents);
  }

  function revalidate(session,options={}){
    if(!session?.ok) return Object.freeze({ok:false,reason:"missing-public-session"});
    const fresh=receive(options);
    if(!fresh.ok) return fresh;
    if(!sameContext(session.context,fresh.context)||session.returnToken!==fresh.returnToken)
      return Object.freeze({ok:false,reason:"stale-save"});
    return fresh;
  }

  // Durable source survives failed asset/geometry/restoration checks.
  function settleReturn(session,{sessionStorage,readiness,now=Date.now,createToken=()=>crypto.randomUUID()}={}){
    if(!session?.ok||!session.returnToken) return fail("missing-return-session");
    try{
      if(session.progress.load().status!=="valid") return fail("save-not-valid");
      return returnStore(sessionStorage,now,createToken).commit({...returnInput(session.returnToken),progress:session.progress,readiness});
    }catch(_){return fail("return-settlement-unavailable");}
  }

  function projectJourney(session,{journey,storage}={}){
    if(!session?.ok||!journey||typeof journey.set!=="function"||!storage||typeof storage.getItem!=="function")
      return Object.freeze({ok:false,reason:"journey-unavailable"});
    try{
      const p=session.projection;
      journey.set("landingMemoryDone",p.landingMemoryDone===true);
      journey.set("gardenStory",copy(p.gardenStory));
      journey.set("companion",p.companion?copy(p.companion):null);
      const raw=storage.getItem(JOURNEY_KEY);
      if(raw===null) return Object.freeze({ok:false,reason:"journey-write-unavailable"});
      const restored=JSON.parse(raw);
      if(restored?.landingMemoryDone!==true||
         JSON.stringify(restored?.gardenStory)!==JSON.stringify(p.gardenStory)||
         JSON.stringify(restored?.companion??null)!==JSON.stringify(p.companion??null))
        return Object.freeze({ok:false,reason:"journey-restore-mismatch"});
      return Object.freeze({ok:true});
    }catch(_){return Object.freeze({ok:false,reason:"journey-write-unavailable"});}
  }

  return Object.freeze({MAP_ID,SPAWN_ID,receive,revalidate,settleReturn,projectJourney,sameContext});
});
