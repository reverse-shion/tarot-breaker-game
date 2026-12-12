/* Authored Starroad west exit. Pure geometry, no browser state on import. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports) module.exports=api;
  else root.TarotStarroadReturn=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  // Place the exit before the tap-to-move arrival tolerance near the map edge.
  const WEST_LINE=Object.freeze({x:65,minY:454,maxY:506});
  const EDGE=Object.freeze({sourceMapId:"hoshisuna",destinationMapId:"star_gate_garden",spawnId:"east_gate",reason:"hoshisuna_to_garden"});
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1448&&p.y>=0&&p.y<=1086;
  function crossesWestExit(from,to){
    if(!valid(from)||!valid(to)||from.x<=WEST_LINE.x||to.x>WEST_LINE.x) return false;
    const y=from.y+(to.y-from.y)*(from.x-WEST_LINE.x)/(from.x-to.x);
    return y>=WEST_LINE.minY&&y<=WEST_LINE.maxY;
  }
  function issueReturn(handoff,storage,state,createToken,now=Date.now){
    const store=handoff.createHandoffStore({storage,now,createToken});
    const issued=store.issue({edge:EDGE,state});
    if(issued.ok||issued.reason!=="handoff-in-flight") return issued;
    try{
      const pending=JSON.parse(storage.getItem(handoff.HANDOFF_KEY));
      if(Object.keys(EDGE).every(key=>pending.edge[key]===EDGE[key])&&JSON.stringify(pending.sourceState)===JSON.stringify(state))
        return {ok:true};
    }catch(_){}
    return issued;
  }
  return Object.freeze({WEST_LINE,EDGE,crossesWestExit,issueReturn});
});
