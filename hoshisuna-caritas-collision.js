/* Starroad-only Caritas footprint exclusion; never changes shared navigation.js. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.TarotHoshisunaCollision=api;
})(typeof window==="object"?window:this,function(){
  "use strict";
  // Includes clearance around the displayed 125x96 sprite.
  const BOUNDS=Object.freeze({left:934,right:1092,top:150,bottom:272});
  // Northbound entrance spans the entire authored walkable corridor at y360.
  // This is a player event line, NOT an additional collision obstacle.
  const APPROACH_LINE=Object.freeze({y:360,left:1040,right:1145});
  const APPROACH_STAGE=Object.freeze({x:1080,y:320});
  const APPROACH_COMPANION=Object.freeze({x:1026,y:327});
  function crossesApproach(from,to){
    if(!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite)||
       from.y<APPROACH_LINE.y||to.y>APPROACH_LINE.y||to.y>=from.y)return false;
    const x=from.x+(to.x-from.x)*(from.y-APPROACH_LINE.y)/(from.y-to.y);
    return x>=APPROACH_LINE.left&&x<=APPROACH_LINE.right;
  }
  // Leaving the choice from the north-side stage mark must not open a
  // loophole. Southward retreat remains free; another northbound step reoffers.
  function needsApproach(from,to){
    return crossesApproach(from,to)||!!(from&&to&&
      [from.x,from.y,to.x,to.y].every(Number.isFinite)&&
      from.y<=APPROACH_LINE.y&&from.x>=900&&from.x<=1170&&to.y<from.y);
  }
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function approachClear(collision,a,b,other,minGap){
    if(!collision.segmentClear(a,b))return false;
    const dx=b.x-a.x,dy=b.y-a.y,k=dx*dx+dy*dy;
    const t=k?Math.max(0,Math.min(1,((other.x-a.x)*dx+(other.y-a.y)*dy)/k)):0;
    return gap({x:a.x+dx*t,y:a.y+dy*t},other)>=minGap-1e-6;
  }
  // Plan both real walks before moving either actor. Prefer Shion leading;
  // if the follower blocks that path, let it go first or wait at a safe mark.
  function planApproach(collision,createNavigator,shion,shiopon){
    function leg(actor,from,target,other){
      const minGap=Math.min(34,gap(from,other));
      const valid=p=>collision.isWalkable(p.x,p.y)&&gap(p,other)>=minGap-1e-6;
      if(!valid(from)||!valid(target))return null;
      const clear=(a,b)=>approachClear(collision,a,b,other,minGap);
      let points;
      if(clear(from,target))points=[target];
      else{
        const blocked={...collision,isWalkable:(x,y)=>valid({x,y}),
          nearestWalkable:p=>valid(p)?{...p}:null,segmentClear:clear};
        points=createNavigator(blocked,12).findPath(from,target)?.points?.slice(1);
      }
      if(!points?.length||gap(points.at(-1),target)>1e-6)return null;
      let previous=from;
      for(const point of points){if(!clear(previous,point))return null;previous=point;}
      return {actor,points,other:{...other},minGap};
    }
    let a=leg("shion",shion,APPROACH_STAGE,shiopon);
    if(a){const b=leg("shiopon",shiopon,APPROACH_COMPANION,APPROACH_STAGE);if(b)return [a,b];}
    let b=leg("shiopon",shiopon,APPROACH_COMPANION,shion);
    if(b){a=leg("shion",shion,APPROACH_STAGE,APPROACH_COMPANION);if(a)return [b,a];}
    for(const park of [{x:1100,y:382},{x:1150,y:390},{x:1115,y:410},{x:1088,y:350}]){
      const wait=leg("shiopon",shiopon,park,shion);if(!wait)continue;
      a=leg("shion",shion,APPROACH_STAGE,park);if(!a)continue;
      b=leg("shiopon",park,APPROACH_COMPANION,APPROACH_STAGE);if(b)return [wait,a,b];
    }
    return null;
  }
  const EPS=0.5;
  let active=true;
  const setActive=(value)=>{active=!!value;return active;};
  const isActive=()=>active;
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const inside=(x,y)=>x>=BOUNDS.left&&x<=BOUNDS.right&&y>=BOUNDS.top&&y<=BOUNDS.bottom;
  // Rectangle clipping: blocks paths that cross the body even when both ends are outside.
  function crossesBody(a,b){
    if(!a||!b||![a.x,a.y,b.x,b.y].every(Number.isFinite))return true;
    if(inside(a.x,a.y)||inside(b.x,b.y))return true;
    const dx=b.x-a.x,dy=b.y-a.y;
    let low=0,high=1;
    for(const [p,q] of [
      [-dx,a.x-BOUNDS.left],[dx,BOUNDS.right-a.x],
      [-dy,a.y-BOUNDS.top],[dy,BOUNDS.bottom-a.y]
    ]){
      if(Math.abs(p)<1e-12){if(q<0)return false;continue;}
      const t=q/p;
      if(p<0)low=Math.max(low,t);
      else high=Math.min(high,t);
      if(low>high)return false;
    }
    return true;
  }
  function wrap(base){
    if(!base||typeof base.isWalkable!=="function"||typeof base.segmentClear!=="function"||
       typeof base.nearestWalkable!=="function")throw new TypeError("Missing shared collision");
    const isWalkable=(x,y)=>base.isWalkable(x,y)&&(!active||!inside(x,y));
    function nearestWalkable(p){
      const candidate=base.nearestWalkable(p);
      if(!candidate)return null;
      if(isWalkable(candidate.x,candidate.y))return candidate;
      const x=clamp(candidate.x,BOUNDS.left,BOUNDS.right);
      const y=clamp(candidate.y,BOUNDS.top,BOUNDS.bottom);
      // The four outward projections keep taps on Caritas outside its collision body.
      const options=[
        {x:BOUNDS.left-EPS,y},{x:BOUNDS.right+EPS,y},
        {x,y:BOUNDS.top-EPS},{x,y:BOUNDS.bottom+EPS}
      ].filter(q=>isWalkable(q.x,q.y));
      options.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
      return options[0]||null;
    }
    return {
      ...base,isWalkable,nearestWalkable,
      segmentClear(a,b){return base.segmentClear(a,b)&&(!active||!crossesBody(a,b));}
    };
  }
  return {BOUNDS,APPROACH_LINE,APPROACH_STAGE,APPROACH_COMPANION,crossesApproach,needsApproach,approachClear,planApproach,inside,crossesBody,wrap,setActive,isActive};
});
